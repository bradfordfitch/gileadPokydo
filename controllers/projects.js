const { Project, Scenario } = require('../models/project');
const { User, Company, UserLog } = require('../models/user');

const deleteProject = async (req, res) => {
  const { projectId } = req.params;
  const project = await Project.findById(projectId);

  if (!project) {
      // Handle case where project is not found
      return res.status(404).send("Project not found");
  }

  // Delete all scenarios within the project
  await Scenario.deleteMany({ _id: { $in: project.scenarios } });

  // Delete the project
  await Project.findByIdAndDelete(projectId);

  // Account stuff
  const user = await User.findById(req.user._id).populate('account');
  const account = await Company.findById(user.account._id).populate('projects');

  if (!account) {
      // Handle case where account is not found
      return res.status(404).send("Account not found");
  }

  // Remove the project from account.projects
  await Company.findByIdAndUpdate(account._id, { $pull: { projects: projectId } });

  // Remove the project from each user's projects array
  await User.updateMany(
      { projects: projectId },
      { $pull: { projects: projectId } }
  );

  // Log Project Deletion
  const userLog = new UserLog({
    user: req.user._id,
    action: 'project_deletion',
    details: projectId
  });
  
  await userLog.save();

  res.redirect(`/user/projects`);
}


const getYearDifference = (date1, date2) => {
    // Convert the input dates to Date objects if they are not already
    const d1 = new Date(date1);
    const d2 = new Date(date2);
  
    // Ensure d1 is the earlier date
    const earlierDate = d1 < d2 ? d1 : d2;
    const laterDate = d1 < d2 ? d2 : d1;
  
    // Calculate the difference in milliseconds
    const differenceInMilliseconds = laterDate - earlierDate;
  
    // Convert milliseconds to years
    const differenceInYears = differenceInMilliseconds / (1000 * 60 * 60 * 24 * 365.25);
  
    // Round to the nearest tenth of a year
    return Math.round(differenceInYears * 100) / 100;
}

const getYearsAndMonthsBetween = (startDate, endDate) => {
  let years = endDate.getFullYear() - startDate.getFullYear();
  let months = endDate.getMonth() - startDate.getMonth();

  // Calculate day difference
  let dayDifference = endDate.getDate() - startDate.getDate();

  if (dayDifference < 0) {
    // If the day of endDate is earlier in the month than startDate
    months--;
  } else if (dayDifference >= 20) {
    // If the day difference is 20 or more, round up to a full month
    months++;
  }

  // Adjust year and month counts
  if (months < 0) {
    years--;
    months += 12;
  }

  // Format output
  if (months === 0) {
    return `${years} year${years > 1 ? 's' : ''}`;
  } else {
    return `${years} year${years > 1 ? 's' : ''}, ${months} month${months > 1 ? 's' : ''}`;
  }
};



const calcGrowth = (department, timeHorizon, yearRounding) => {
    const { growth, currentHeadcount } = department;
    const { typeOfGrowth, growthRate } = growth;
    const rate = growthRate / 100;
    // console.log("Current HC: ", currentHeadcount)
    // console.log("Rate: ", rate)
    // console.log("Time Horizon: ", timeHorizon)
    // console.log("Year Rounding: ", yearRounding)
    if (typeOfGrowth === "No Growth") {
      return Number(currentHeadcount);
    } else if (typeOfGrowth === "Manual") {
      return Number(currentHeadcount) + Number(growthRate)
    } else if (typeOfGrowth === "Straight-Line") {
      if (yearRounding) {
        const roundedTimeHorizon = Math.max(1, Math.round(Number(timeHorizon)))
        console.log("Rounded Time Horizon: ", roundedTimeHorizon)
        return Math.round(Number(currentHeadcount) * rate * roundedTimeHorizon + Number(currentHeadcount));
      } else {
        return Math.round(Number(currentHeadcount) * rate * Number(timeHorizon) + Number(currentHeadcount));
      }
    } else if (typeOfGrowth === "Compounding") {
      if (yearRounding) {
        const roundedTimeHorizon = Math.max(1, Math.round(Number(timeHorizon)))
        console.log("Rounded Time Horizon: ", roundedTimeHorizon)
        return Math.round(Number(currentHeadcount) * Math.pow(1 + rate, roundedTimeHorizon));
      } else {
        return Math.round(Number(currentHeadcount) * Math.pow(1 + rate, timeHorizon));
      }
    }
};

const calcPlusMinus = (department) => {
    return department.planningHeadcount - department.currentHeadcount;
};

const getMeasureValue = (scenario, measure, project) => {
  const { measureId } = measure;

  if (measureId === 'headcount') {
    return scenario.planningPopulation; 
  } else if (measureId === 'totalIndividualSeats') {
    return scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all; 
  } else if (measureId === 'totalAssignedSeats') {
    return scenario.summaryStats.workstations.assigned + scenario.summaryStats.offices.assigned; 
  } else if (measureId === 'totalSharedSeats') {
    return scenario.summaryStats.workstations.shared + scenario.summaryStats.offices.shared; 
  } else if (measureId === 'sharingRatioSharingPop') {
    let sharingPopulation = 0
    scenario.departments.forEach(department => sharingPopulation += department.sharingPopulation)
    return `${(sharingPopulation / (scenario.summaryStats.workstations.shared + scenario.summaryStats.offices.shared)).toFixed(2)} : 1.00`; 
  } else if (measureId === 'sharingRatioAll') {
    return `${(scenario.planningPopulation / (scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all)).toFixed(2)} : 1.00`; 
  } else if (measureId === 'rsfPerSeat') {
    return Math.round(scenario.totalArea.rentable / (scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all)); 
  } else if (measureId === 'rsfPerEmployee') {
    return Math.round(scenario.totalArea.rentable / scenario.planningPopulation); 
  } else if (measureId === 'totalRSF') {
    return Math.round(scenario.totalArea.rentable).toLocaleString("en-US"); 
  } else if (measureId === 'totalUSF') {
    return Math.round(scenario.totalArea.usable).toLocaleString("en-US"); 
  } else if (measureId === 'totalNSF') {
    return Math.round(scenario.totalArea.net).toLocaleString("en-US"); 
  } else if (measureId === 'numFloors') {
    return scenario.designAssumptions.numFloors; 
  } else if (measureId === 'numWorkstationsTotal') {
    return scenario.summaryStats.workstations.all; 
  } else if (measureId === 'numWorkstationsAssigned') {
    return scenario.summaryStats.workstations.assigned; 
  } else if (measureId === 'numWorkstationsShared') {
    return scenario.summaryStats.workstations.shared; 
  } else if (measureId === 'numOfficesTotal') {
    return scenario.summaryStats.offices.all; 
  } else if (measureId === 'numOfficesAssigned') {
    return scenario.summaryStats.offices.assigned; 
  } else if (measureId === 'numOfficesShared') {
    return scenario.summaryStats.offices.shared; 
  } else if (measureId === 'typeWorkstation') {
    return scenario.defaultSeating.defaultWorkstation.fullName
  } else if (measureId === 'typeOffice') {
    return scenario.defaultSeating.defaultOffice.fullName
  } else if (measureId === 'numMeetingRooms') {
    return scenario.summaryStats.meetingRooms.settings; 
  } else if (measureId === 'numMeetingRoomSeats') {
    return scenario.summaryStats.meetingRooms.seats; 
  } else if (measureId === 'numOpenCollabs') {
    return scenario.summaryStats.openCollabs.settings; 
  } else if (measureId === 'numOpenCollabSeats') {
    return scenario.summaryStats.openCollabs.seats; 
  } else if (measureId === 'totalCollaborationSeats') {
    return scenario.summaryStats.meetingRooms.seats + scenario.summaryStats.openCollabs.seats; 
  } else if (measureId === 'totalCollaborationSettings') {
    return scenario.summaryStats.meetingRooms.settings + scenario.summaryStats.openCollabs.settings; 
  } else if (measureId === 'collaborationRatioEnclosed') {
    return `${(scenario.summaryStats.meetingRooms.seats / (scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all)).toFixed(2)} : 1.00`; 
  } else if (measureId === 'collaborationRatioAll') {
    return `${((scenario.summaryStats.meetingRooms.seats + scenario.summaryStats.openCollabs.seats) / (scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all)).toFixed(2)} : 1.00`; 
  } else if (measureId === 'totalCost') {
    return `${project.currency ? project.currency : ''}${Math.round(scenario.financials.totalCost).toLocaleString("en-US")}`; 
  } else if (measureId === 'spaceSavings') {
    if (project.currentRentable && project.currentRentable > 0) {
      return `${(project.currentRentable-Math.round(scenario.totalArea.rentable)).toLocaleString("en-US")} (${Math.round((project.currentRentable-scenario.totalArea.rentable) / project.currentRentable * 100)}%)`
    } else {
      return 'Missing current rentable'
    }
  }
  return 'Not found'; // Default return value if measureId doesn't match
}

const getMeasureValueArea = (scenario, measure, project) => {
  const { measureId } = measure;

  if (measureId === 'headcount') {
    return scenario.dynamicHeadcount; 
  } else if (measureId === 'totalIndividualSeats') {
    return scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all; 
  } else if (measureId === 'totalAssignedSeats') {
    return scenario.summaryStats.workstations.assigned + scenario.summaryStats.offices.assigned; 
  } else if (measureId === 'totalSharedSeats') {
    return scenario.summaryStats.workstations.shared + scenario.summaryStats.offices.shared; 
  } else if (measureId === 'sharingRatioSharingPop') {    
    return `${((scenario.dynamicHeadcount - scenario.summaryStats.workstations.assigned - scenario.summaryStats.offices.assigned) / (scenario.summaryStats.workstations.shared + scenario.summaryStats.offices.shared)).toFixed(2)} : 1.00`; 
  } else if (measureId === 'sharingRatioAll') {
    return `${(scenario.dynamicHeadcount / (scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all)).toFixed(2)} : 1.00`; 
  } else if (measureId === 'rsfPerSeat') {
    return Math.round(scenario.dynamicArea / (scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all)); 
  } else if (measureId === 'rsfPerEmployee') {
    return Math.round(scenario.dynamicArea / scenario.dynamicHeadcount); 
  } else if (measureId === 'totalRSF') {
    return Math.round(scenario.totalArea.rentable).toLocaleString("en-US"); 
  } else if (measureId === 'totalUSF') {
    return Math.round(scenario.totalArea.usable).toLocaleString("en-US"); 
  } else if (measureId === 'totalNSF') {
    return Math.round(scenario.totalArea.net).toLocaleString("en-US"); 
  } else if (measureId === 'numFloors') {
    return scenario.designAssumptions.numFloors; 
  } else if (measureId === 'numWorkstationsTotal') {
    return scenario.summaryStats.workstations.all; 
  } else if (measureId === 'numWorkstationsAssigned') {
    return scenario.summaryStats.workstations.assigned; 
  } else if (measureId === 'numWorkstationsShared') {
    return scenario.summaryStats.workstations.shared; 
  } else if (measureId === 'numOfficesTotal') {
    return scenario.summaryStats.offices.all; 
  } else if (measureId === 'numOfficesAssigned') {
    return scenario.summaryStats.offices.assigned; 
  } else if (measureId === 'numOfficesShared') {
    return scenario.summaryStats.offices.shared; 
  } else if (measureId === 'typeWorkstation') {
    return scenario.defaultSeating.defaultWorkstation.fullName
  } else if (measureId === 'typeOffice') {
    return scenario.defaultSeating.defaultOffice.fullName
  } else if (measureId === 'numMeetingRooms') {
    return scenario.summaryStats.meetingRooms.settings; 
  } else if (measureId === 'numMeetingRoomSeats') {
    return scenario.summaryStats.meetingRooms.seats; 
  } else if (measureId === 'numOpenCollabs') {
    return scenario.summaryStats.openCollabs.settings; 
  } else if (measureId === 'numOpenCollabSeats') {
    return scenario.summaryStats.openCollabs.seats; 
  } else if (measureId === 'totalCollaborationSeats') {
    return scenario.summaryStats.meetingRooms.seats + scenario.summaryStats.openCollabs.seats; 
  } else if (measureId === 'totalCollaborationSettings') {
    return scenario.summaryStats.meetingRooms.settings + scenario.summaryStats.openCollabs.settings; 
  } else if (measureId === 'collaborationRatioEnclosed') {
    return `${(scenario.summaryStats.meetingRooms.seats / (scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all)).toFixed(2)} : 1.00`; 
  } else if (measureId === 'collaborationRatioAll') {
    return `${((scenario.summaryStats.meetingRooms.seats + scenario.summaryStats.openCollabs.seats) / (scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all)).toFixed(2)} : 1.00`; 
  } else if (measureId === 'totalCost') {
    return `${project.currency ? project.currency : ''}${Math.round(scenario.financials.totalCost).toLocaleString("en-US")}`; 
  } else if (measureId === 'spaceSavings') {
    if (project.currentRentable && project.currentRentable > 0) {
      return `${(project.currentRentable-Math.round(scenario.totalArea.rentable)).toLocaleString("en-US")} (${Math.round((project.currentRentable-scenario.totalArea.rentable) / project.currentRentable * 100)}%)`
    } else {
      return 'Missing current rentable'
    }
  }
  return 'Not found'; // Default return value if measureId doesn't match
}

const getTestFits = (project) => {
  try {
    const allTestFits = [];
    
    project.scenarios.forEach(scenario => {
      if (scenario.testFits && scenario.testFits.length > 0) {
        scenario.testFits.forEach(testFit => {
          allTestFits.push({
            ...testFit.toObject(),
            scenarioId: scenario._id,
            scenarioName: scenario.name
          });
        });
      }
    });

    return allTestFits;

  } catch (error) {
    console.error('Error fetching test fits array:', error);
    throw error;
  }
};

async function findProjectByScenarioId(scenarioId) {
  try {
    const project = await Project.findOne({
      scenarios: scenarioId
    });
    
    return project;
  } catch (error) {
    console.error('Error finding project by scenario ID:', error);
    throw error;
  }
}

module.exports = {
  getMeasureValueArea,
  getMeasureValue,
  calcGrowth,
  getYearsAndMonthsBetween,
  getYearDifference,
  deleteProject,
  calcPlusMinus,
  getTestFits,
  findProjectByScenarioId
};