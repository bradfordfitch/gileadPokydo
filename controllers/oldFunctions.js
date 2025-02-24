module.exports.solveForHeadcount = async (targetArea, scenarioId) => {
    let dynamicHeadcount = 1;
    let dynamicArea = 0;
    let totalUsable = 0
    let totalNet = 0

    let individualNet = 0;
    let individualUsable = 0;

    const scenario = await Scenario.findById(scenarioId);
    const { spaces } = scenario;
    const noIndividual = spaces.filter(space => space.category != "Individual");
    const turnedOnSpaces = getSpaces(noIndividual);
    const turnedOffSpaces = getTurnedOffSpaces(spaces);
    const allOtherSpaces = turnedOnSpaces.filter(space => space.category != 'Individual' && space.category != 'Collaboration')
    const { percentAssigned, dsr, assignedPercentEnclosed, sharedPercentEnclosed, defaultWorkstation, defaultOffice } = scenario.defaultSeating;
    const { designAssumptions } = scenario;

    console.log("Workpoints Map:", scenario.workpoints)

    // Added this fairly last minute to make ejs work like the other assumptions page
        // Doing this to display categories with spaces that are all off.
        // Otherwise you could never access the space
        const uniqueCategories = Array.from(new Set(spaces.map(space => space.category)));

        const categoriesWithAllOff = uniqueCategories.filter(category => 
        spaces
            .filter(space => space.category === category)
            .every(space => space.onByDefault === false)
        );

    // Stuff for Assumptions Page GUI
    const meetingRooms = turnedOnSpaces.filter(space => space.category === 'Collaboration' && space.openEnclosed === 'Enclosed')
    const openCollab = turnedOnSpaces.filter(space => space.category === 'Collaboration' && space.openEnclosed === 'Open')
    const programHelper = organizeSpaces(turnedOnSpaces);

    let assignedPopulation = 0;
    let sharingPopulation = 0;

    let individualSeats = 0;

    let assignedWorkstationsObject = {totalQty: 0, spaces: []};
    let sharedWorkstationsObject = {totalQty: 0, spaces: []};
    let assignedOfficesObject = {totalQty: 0, spaces: []};
    let sharedOfficesObject = {totalQty: 0, spaces: []};

    // Unit Values for Allocation
    allocationUnits = {
        'individual seats' : individualSeats,
        'headcount' : dynamicHeadcount,
        'sharing population': sharingPopulation,
        'building': 1,
        'floors': scenario.designAssumptions.numFloors,
        'specific departments': 0
    }

    const workstationSize = defaultWorkstation.size.size;
    const officeSize = defaultOffice.size.size;

    let individualSpace = 0;
    let collaborationSpace = 0;
    let restOfSpace = 0;

    while (dynamicArea < targetArea) {
      // console.log("*********************")
      // console.log("Dynamic Headcount at start of a loop: ", dynamicHeadcount);
      // Reset Space Totals
        individualSpace = 0;
        collaborationSpace = 0;
        restOfSpace = 0;

        // Calculate individual space
        assignedWorkstationsObject = {totalQty: 0, spaces: []};
        sharedWorkstationsObject = {totalQty: 0, spaces: []};
        assignedOfficesObject = {totalQty: 0, spaces: []};
        sharedOfficesObject = {totalQty: 0, spaces: []};

        individualSeats = 0;

        if (scenario.designAssumptions.individualAllocation === "Standard") {
          let individualSeatsObject = getIndividualSeats(dynamicHeadcount, percentAssigned, assignedPercentEnclosed, dsr, sharedPercentEnclosed)
          
          // console.log("Individual Seat Object:")
          // console.log(individualSeatsObject)
          let assignedWorkstations = individualSeatsObject.workstations.assigned;
          let sharedWorkstations = individualSeatsObject.workstations.shared;
          let assignedOffices = individualSeatsObject.offices.assigned;
          let sharedOffices = individualSeatsObject.offices.shared
          individualSeats = assignedWorkstations + sharedWorkstations + assignedOffices + sharedOffices
          allocationUnits['individual seats'] = individualSeats;
          allocationUnits['sharing population'] = (dynamicHeadcount - assignedWorkstations - assignedOffices);
          
          assignedWorkstationsObject.totalQty = assignedWorkstations
          assignedWorkstationsObject.spaces.push({ object: defaultWorkstation, qty: assignedWorkstations })

          sharedWorkstationsObject.totalQty = sharedWorkstations
          sharedWorkstationsObject.spaces.push({ object: defaultWorkstation, qty: sharedWorkstations })

          assignedOfficesObject.totalQty = assignedOffices
          assignedOfficesObject.spaces.push({ object: defaultOffice, qty: assignedOffices })

          sharedOfficesObject.totalQty = sharedOffices
          sharedOfficesObject.spaces.push({ object: defaultOffice, qty: sharedOffices })

          // Recalculate individual space based on updated individual seats
          individualSpace += (assignedWorkstations + sharedWorkstations) * workstationSize / (1 - designAssumptions.openCirculation / 100) * (1 + designAssumptions.lossFactor / 100); 
          individualSpace += (assignedOffices + sharedOffices) * officeSize / (1 - designAssumptions.enclosedCirculation / 100) * (1 + designAssumptions.lossFactor / 100); 

          // console.log("Individual Seats: ", individualSeats)
          // console.log("Individual Space: ", individualSpace)
          // Add individual space to running/dynamic area total
          dynamicArea = individualSpace;

          allocationUnits['individual seats'] = individualSeats;
          allocationUnits['sharing population'] = dynamicHeadcount - assignedWorkstations - assignedOffices;
        } else {
          // Advanced Allocation
          let assignedSeats;
          let sharedSeats;

          // let assignedWorkstations = 0
          // let sharedWorkstations = 0
          // let assignedOffices = 0
          // let sharedOffices = 0

          const workstationsWithAssignedComposition = spaces.filter(s => s.subcategory === 'Workstation' && s.individualComposition.assignedComposition > 0)
          const workstationsWithSharedComposition = spaces.filter(s => s.subcategory === 'Workstation' && s.individualComposition.sharedComposition > 0)
          const officesWithAssignedComposition = spaces.filter(s => s.subcategory === 'Office' && s.individualComposition.assignedComposition > 0)
          const officesWithSharedComposition = spaces.filter(s => s.subcategory === 'Office' && s.individualComposition.sharedComposition > 0)

          if (percentAssigned === 100) {
            assignedPopulation = dynamicHeadcount
            assignedSeats = dynamicHeadcount;
            sharingPopulation = 0
            sharedSeats = 0;

            workstationsWithAssignedComposition.forEach(space => {
              // console.log("Space: ", space.fullName)
              const composition = space.individualComposition.assignedComposition
              const qty = Math.round(composition / 100 * assignedSeats)
              //console.log("Composition: ", composition)
              //console.log("Qty: ", qty)

              individualSeats += qty
              assignedWorkstationsObject.totalQty += qty
              assignedWorkstationsObject.spaces.push({ object: space, qty: qty })

              individualSpace += space.size.size * qty / (1 - designAssumptions.openCirculation / 100) * (1 + designAssumptions.lossFactor / 100)
            })

            officesWithAssignedComposition.forEach(space => {
              //console.log("Space: ", space.fullName)
              
              const composition = space.individualComposition.assignedComposition
              const qty = Math.round(composition / 100 * assignedSeats)

              //console.log("Composition: ", composition)
              //console.log("Qty: ", qty)
              individualSeats += qty
              assignedOfficesObject.totalQty += qty
              assignedOfficesObject.spaces.push({ object: space, qty: qty })

              individualSpace += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100) * (1 + designAssumptions.lossFactor / 100)
            })

            // console.log("Individual Seats: ", individualSeats)
          } else {
            assignedPopulation = Math.ceil(dynamicHeadcount * percentAssigned / 100);
            //console.log("assigned population: ", assignedPopulation)
            sharingPopulation = dynamicHeadcount - assignedPopulation;
            //console.log("sharing population: ", sharingPopulation)

            assignedSeats = assignedPopulation;
            //console.log("assignedPopulation: ", assignedSeats)
            sharedSeats = Math.floor(sharingPopulation / dsr);
            //console.log("shared seats: ", sharedSeats)

            //console.log("assignedPopulation", assignedPopulation)
            //console.log("sharingPopulation", sharingPopulation)
            //console.log("assignedSeats", assignedSeats)
            //console.log("sharedSeats", sharedSeats)

            workstationsWithAssignedComposition.forEach(space => {
              //console.log("Workstation: ", space.name)
              
              // console.log(space.name)
              const composition = space.individualComposition.assignedComposition / 100
              const qty = Math.round(composition * assignedSeats)
              // console.log("Qty:", qty)
              

              //console.log("composition", composition)
              //console.log("qty", qty)
              //console.log("*****")

              individualSeats += qty
              assignedWorkstationsObject.totalQty += qty
              assignedWorkstationsObject.spaces.push({ object: space, qty: qty })

              individualSpace += space.size.size * qty / (1 - designAssumptions.openCirculation / 100) * (1 + designAssumptions.lossFactor / 100)
            })

            officesWithAssignedComposition.forEach(space => {
              //console.log("Office: ", space.name)
              // console.log(space.name)
              const composition = space.individualComposition.assignedComposition / 100
              const qty = Math.round(composition * assignedSeats)
              // console.log("Qty:", qty)
              
              
              //console.log("composition: ", composition)
              //console.log("qty: ", qty)

              //console.log("*****")

              individualSeats += qty
              assignedOfficesObject.totalQty += qty
              assignedOfficesObject.spaces.push({ object: space, qty: qty })

              individualSpace += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100) * (1 + designAssumptions.lossFactor / 100)
            })

            workstationsWithSharedComposition.forEach(space => {
              //console.log("Workstation: ", space.name)
              // console.log(space.name)
              const composition = space.individualComposition.sharedComposition / 100
              const qty = Math.round(composition * sharedSeats)

              //console.log("composition: ", composition)
              //console.log("qty: ", qty)

              individualSeats += qty
              sharedWorkstationsObject.totalQty += qty
              sharedWorkstationsObject.spaces.push({ object: space, qty: qty })

              individualSpace += space.size.size * qty / (1 - designAssumptions.openCirculation / 100) * (1 + designAssumptions.lossFactor / 100)
            })

            officesWithSharedComposition.forEach(space => {
              //console.log("Office: ", space.name)
              // console.log(space.name)
              const composition = space.individualComposition.sharedComposition / 100
              const qty = Math.round(composition * sharedSeats)
              
              // console.log("Qty:", qty)
              
              //console.log("composition", composition)
              //console.log("qty", qty)
              //console.log("*****")

              individualSeats += qty
              sharedOfficesObject.totalQty += qty
              sharedOfficesObject.spaces.push({ object: space, qty: qty })

              individualSpace += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100) * (1 + designAssumptions.lossFactor / 100)
            })
          }

          // Add individual space to running/dynamic area total
          dynamicArea = individualSpace;

          // console.log("Individual Seats: ", individualSeats)
          // console.log("Individual Space: ", individualSpace)

          allocationUnits['individual seats'] = individualSeats;
          allocationUnits['sharing population'] = sharingPopulation;
        }
        
        // Then Solve For Collaboration Space
        collabObject = calcCollabSpaces(turnedOnSpaces, individualSeats, designAssumptions, allocationUnits, scenario)
        collaborationSpace = collabObject.collaborationSpace

        // Add collab space to running/dynamic area total\
        dynamicArea += collaborationSpace;
        
        // Then Solve for Other Spaces
        allOtherSpaces.forEach(space => {
            getQuantity(space, allocationUnits)
            const finalQty = space.qty.initialQty + space.qty.escalations;
            const size = getSize(space, allocationUnits);
            restOfSpace += (finalQty * size / (1 - (space.openEnclosed === 'Enclosed' ? designAssumptions.enclosedCirculation : designAssumptions.openCirculation) / 100) * (1 + designAssumptions.lossFactor / 100))
        })

        // Add those spaces to running/dynamic area total
        dynamicArea += restOfSpace;

        // console.log("Individual Space: ", individualSpace)
        // console.log("Collaboration Space: ", collaborationSpace)
        // console.log("Rest of Space: ", restOfSpace)
        // console.log("Dynamic Area at end of loop: ", dynamicArea);
        // console.log("************************************");

        // Increment headcount at the end
        dynamicHeadcount += 1;
        allocationUnits['headcount'] = dynamicHeadcount;

    }
    // console.log("*******************")
    // console.log("OUT of While Loop")
    // Reduce Headcount By 2 Person So that you're not over your target because dynamicHeadcount is incremented by 1 even after you go over target.
    dynamicHeadcount -= 2;
    
    console.log("Dynamic Headcount: ", dynamicHeadcount)

    // Then recalculate everything
    // Reset Space Totals
    individualSpace = 0;
    collaborationSpace = 0;
    restOfSpace = 0;

    // Calculate individual space
    assignedWorkstationsObject = {totalQty: 0, spaces: []};
    sharedWorkstationsObject = {totalQty: 0, spaces: []};
    assignedOfficesObject = {totalQty: 0, spaces: []};
    sharedOfficesObject = {totalQty: 0, spaces: []};

    individualSeats = 0;

    // Work Point Stuff
    // Initialize a new Map to avoid modifying the existing one directly
    let newWorkpoints = new Map();

    const updatedCategories = new Set();

    scenario.summaryStats.workstations.assigned = 0
    scenario.summaryStats.workstations.shared = 0
    scenario.summaryStats.workstations.all = 0

    scenario.summaryStats.offices.assigned = 0
    scenario.summaryStats.offices.shared = 0
    scenario.summaryStats.offices.all = 0

    if (scenario.designAssumptions.individualAllocation === "Standard") {
      let individualSeatsObject = getIndividualSeats(dynamicHeadcount, percentAssigned, assignedPercentEnclosed, dsr, sharedPercentEnclosed)
      
      // console.log("Individual Seat Object:")
      // console.log(individualSeatsObject)
      let assignedWorkstations = individualSeatsObject.workstations.assigned;
      let sharedWorkstations = individualSeatsObject.workstations.shared;
      let assignedOffices = individualSeatsObject.offices.assigned;
      let sharedOffices = individualSeatsObject.offices.shared
      individualSeats = assignedWorkstations + sharedWorkstations + assignedOffices + sharedOffices
      allocationUnits['individual seats'] = individualSeats;
      allocationUnits['sharing population'] = (dynamicHeadcount - assignedWorkstations - assignedOffices);
      
      assignedWorkstationsObject.totalQty = assignedWorkstations
      assignedWorkstationsObject.spaces.push({ object: defaultWorkstation, qty: assignedWorkstations })

      sharedWorkstationsObject.totalQty = sharedWorkstations
      sharedWorkstationsObject.spaces.push({ object: defaultWorkstation, qty: sharedWorkstations })

      assignedOfficesObject.totalQty = assignedOffices
      assignedOfficesObject.spaces.push({ object: defaultOffice, qty: assignedOffices })

      sharedOfficesObject.totalQty = sharedOffices
      sharedOfficesObject.spaces.push({ object: defaultOffice, qty: sharedOffices })

      // Recalculate individual space based on updated individual seats
      individualSpace += (assignedWorkstations + sharedWorkstations) * workstationSize / (1 - designAssumptions.openCirculation / 100) * (1 + designAssumptions.lossFactor / 100); 
      individualSpace += (assignedOffices + sharedOffices) * officeSize / (1 - designAssumptions.enclosedCirculation / 100) * (1 + designAssumptions.lossFactor / 100); 

      // console.log("Individual Seats: ", individualSeats)
      // console.log("Individual Space: ", individualSpace)
      // Add individual space to running/dynamic area total
      dynamicArea = individualSpace;

      scenario.summaryStats.workstations.assigned += assignedWorkstations
      scenario.summaryStats.workstations.shared += sharedWorkstations
      scenario.summaryStats.workstations.all += (assignedWorkstations + sharedWorkstations)

      scenario.summaryStats.offices.assigned += assignedOffices
      scenario.summaryStats.offices.shared += sharedOffices
      scenario.summaryStats.offices.all += (assignedOffices + sharedOffices)

      individualNet += ((assignedWorkstations + sharedWorkstations) * workstationSize + (assignedOffices + sharedOffices) * officeSize)
      totalNet += ((assignedWorkstations + sharedWorkstations) * workstationSize + (assignedOffices + sharedOffices) * officeSize)
      
      individualUsable += ((assignedWorkstations + sharedWorkstations) * workstationSize / (1 - designAssumptions.openCirculation / 100)) + ((assignedOffices + sharedOffices) * officeSize / (1 - designAssumptions.enclosedCirculation / 100))
      totalUsable += ((assignedWorkstations + sharedWorkstations) * workstationSize / (1 - designAssumptions.openCirculation / 100)) + ((assignedOffices + sharedOffices) * officeSize / (1 - designAssumptions.enclosedCirculation / 100))
    
      allocationUnits['individual seats'] = individualSeats;
      allocationUnits['sharing population'] = dynamicHeadcount - assignedWorkstations - assignedOffices;
    } else {
      // Advanced Allocation
      let assignedSeats;
      let sharedSeats;

      // let assignedWorkstations = 0
      // let sharedWorkstations = 0
      // let assignedOffices = 0
      // let sharedOffices = 0

      const workstationsWithAssignedComposition = spaces.filter(s => s.subcategory === 'Workstation' && s.individualComposition.assignedComposition > 0)
      const workstationsWithSharedComposition = spaces.filter(s => s.subcategory === 'Workstation' && s.individualComposition.sharedComposition > 0)
      const officesWithAssignedComposition = spaces.filter(s => s.subcategory === 'Office' && s.individualComposition.assignedComposition > 0)
      const officesWithSharedComposition = spaces.filter(s => s.subcategory === 'Office' && s.individualComposition.sharedComposition > 0)

      if (percentAssigned === 100) {
        assignedPopulation = dynamicHeadcount
        assignedSeats = dynamicHeadcount;
        sharingPopulation = 0
        sharedSeats = 0;

        workstationsWithAssignedComposition.forEach(space => {
          const composition = space.individualComposition.assignedComposition
          const qty = Math.round(composition / 100 * assignedSeats)
          individualSeats += qty
          scenario.summaryStats.workstations.assigned += qty
          assignedWorkstationsObject.totalQty += qty
          assignedWorkstationsObject.spaces.push({ object: space, qty: qty })

          individualNet += space.size.size * qty;
          totalNet += space.size.size * qty;
          
          individualUsable += space.size.size * qty / (1 - designAssumptions.openCirculation / 100)
          totalUsable += space.size.size * qty / (1 - designAssumptions.openCirculation / 100)
          
          individualSpace += space.size.size * qty / (1 - designAssumptions.openCirculation / 100) * (1 + designAssumptions.lossFactor / 100)
        })

        officesWithAssignedComposition.forEach(space => {
          const composition = space.individualComposition.assignedComposition
          const qty = Math.round(composition / 100 * assignedSeats)
          individualSeats += qty
          scenario.summaryStats.offices.assigned += qty
          assignedOfficesObject.totalQty += qty
          assignedOfficesObject.spaces.push({ object: space, qty: qty })

          individualNet += space.size.size * qty;
          totalNet += space.size.size * qty;

          individualUsable += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100)
          totalUsable += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100)

          individualSpace += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100) * (1 + designAssumptions.lossFactor / 100)
        })
      } else {
        assignedPopulation = Math.ceil(dynamicHeadcount * percentAssigned / 100);
        sharingPopulation = dynamicHeadcount - assignedPopulation;

        assignedSeats = assignedPopulation;
        sharedSeats = Math.floor(sharingPopulation / dsr);

        // console.log("assignedPopulation", assignedPopulation)
        // console.log("sharingPopulation", sharingPopulation)
        // console.log("assignedSeats", assignedSeats)
        // console.log("sharedSeats", sharedSeats)

        workstationsWithAssignedComposition.forEach(space => {
          // console.log(space.name)
          const composition = space.individualComposition.assignedComposition / 100
          const qty = Math.round(composition * assignedSeats)

          // console.log("composition", composition)
          // console.log("qty", qty)

          individualSeats += qty
          scenario.summaryStats.workstations.assigned += qty
          assignedWorkstationsObject.totalQty += qty
          assignedWorkstationsObject.spaces.push({ object: space, qty: qty })

          individualNet += space.size.size * qty;
          totalNet += space.size.size * qty;

          individualUsable += space.size.size * qty / (1 - designAssumptions.openCirculation / 100)
          totalUsable += space.size.size * qty / (1 - designAssumptions.openCirculation / 100)
          
          individualSpace += space.size.size * qty / (1 - designAssumptions.openCirculation / 100) * (1 + designAssumptions.lossFactor / 100)
        })

        officesWithAssignedComposition.forEach(space => {
          // console.log(space.name)
          const composition = space.individualComposition.assignedComposition / 100
          const qty = Math.round(composition * assignedSeats)
          
          // console.log("composition", composition)
          // console.log("qty", qty)

          individualSeats += qty
          scenario.summaryStats.offices.assigned += qty
          assignedOfficesObject.totalQty += qty
          assignedOfficesObject.spaces.push({ object: space, qty: qty })

          individualNet += space.size.size * qty;
          totalNet += space.size.size * qty;
          
          individualUsable += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100)
          totalUsable += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100)
          
          individualSpace += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100) * (1 + designAssumptions.lossFactor / 100)
        })

        workstationsWithSharedComposition.forEach(space => {
          // console.log(space.name)
          const composition = space.individualComposition.sharedComposition / 100
          const qty = Math.round(composition * sharedSeats)

          // console.log("composition", composition)
          // console.log("qty", qty)

          individualSeats += qty
          scenario.summaryStats.workstations.shared += qty
          sharedWorkstationsObject.totalQty += qty
          sharedWorkstationsObject.spaces.push({ object: space, qty: qty })

          individualNet += space.size.size * qty;
          totalNet += space.size.size * qty;
          
          individualUsable += space.size.size * qty / (1 - designAssumptions.openCirculation / 100)
          totalUsable += space.size.size * qty / (1 - designAssumptions.openCirculation / 100)
          
          individualSpace += space.size.size * qty / (1 - designAssumptions.openCirculation / 100) * (1 + designAssumptions.lossFactor / 100)
        })

        officesWithSharedComposition.forEach(space => {
          // console.log(space.name)
          const composition = space.individualComposition.sharedComposition / 100
          const qty = Math.round(composition * sharedSeats)
          
          // console.log("composition", composition)
          // console.log("qty", qty)

          individualSeats += qty
          scenario.summaryStats.offices.shared += qty
          sharedOfficesObject.totalQty += qty
          sharedOfficesObject.spaces.push({ object: space, qty: qty })

          individualNet += space.size.size * qty;
          totalNet += space.size.size * qty;

          individualUsable += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100)
          totalUsable += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100)
          
          individualSpace += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100) * (1 + designAssumptions.lossFactor / 100)
        })
      }

      // Add individual space to running/dynamic area total
      dynamicArea = individualSpace;

      // console.log("Individual Seats: ", individualSeats)
      // console.log("Individual Space: ", individualSpace)

      allocationUnits['individual seats'] = individualSeats;
      allocationUnits['sharing population'] = sharingPopulation;
    }

    //console.log("Individual Net: ", individualNet)
    //console.log("Individual Usable: ", individualUsable)

    scenario.sharingPopulation = allocationUnits['sharing population']

    // Calculate and set 'Individual' workpoints
    const individualEfficiency = scenario.workpoints.get("Individual")?.efficiency || 100;

    console.log("Individual Efficiency: ", individualEfficiency, " type: ", typeof individualEfficiency)
    console.log("Individual Seats: ", individualSeats)

    newWorkpoints.set("Individual", {
      totalSeats: individualSeats,
      efficiency: individualEfficiency
    });

    console.log("What is being added to scenario.totalWorkpoints: ", Math.round(individualSeats * individualEfficiency / 100))
    scenario.totalWorkpoints = 0;
    scenario.totalWorkpoints += Math.round(individualSeats * individualEfficiency / 100);

      
  // Then Solve For Collaboration Space
  collabObject = calcCollabSpaces(turnedOnSpaces, individualSeats, designAssumptions, allocationUnits, scenario)
  collaborationSpace = collabObject.collaborationSpace

  // Calculate and set 'Collaboration' workpoints
  const collaborationTotalSeats = collabObject.meetingRooms.seats + collabObject.openCollabs.seats;
  const collaborationEfficiency = scenario.workpoints.get("Collaboration")?.efficiency || 100;

  newWorkpoints.set("Collaboration", {
    totalSeats: collaborationTotalSeats,
    efficiency: collaborationEfficiency
  });

  console.log("Collaboration Total Seats: ", collaborationTotalSeats)
  console.log("Collaboration Efficiency: ", collaborationEfficiency)
  console.log("What is being added to scenario.totalWorkpoints: ", Math.round(collaborationTotalSeats * collaborationEfficiency / 100))

  scenario.totalWorkpoints += Math.round(collaborationTotalSeats * collaborationEfficiency / 100);


  // Add collab space to running/dynamic area total
  totalNet += collabObject.net;
  totalUsable += collabObject.usable;
  dynamicArea += collaborationSpace;

  console.log("Got to the new workpoint logic...")

  // Step 1: Declare a Map to track totalSeats for each category
  const categorySeatTotals = new Map();

  // Process allOtherSpaces to calculate area and seat totals
  allOtherSpaces.forEach(space => {
      getQuantity(space, allocationUnits);
      const finalQty = space.qty.initialQty + space.qty.escalations;
      const size = getSize(space, allocationUnits);

      totalNet += finalQty * size;
      totalUsable += (finalQty * size / (1 - (space.openEnclosed === 'Enclosed' ? designAssumptions.enclosedCirculation : designAssumptions.openCirculation) / 100));
      restOfSpace += (finalQty * size / (1 - (space.openEnclosed === 'Enclosed' ? designAssumptions.enclosedCirculation : designAssumptions.openCirculation) / 100) * (1 + designAssumptions.lossFactor / 100));

      if (space.seats) {
          updatedCategories.add(space.category);

          // Step 2: Track seat totals in the Map
          const seatTotal = space.seats * finalQty;

          if (categorySeatTotals.has(space.category)) {
              categorySeatTotals.set(space.category, categorySeatTotals.get(space.category) + seatTotal);
          } else {
              categorySeatTotals.set(space.category, seatTotal);
          }
      }
  });

  // Step 3: Update newWorkpoints after processing all spaces
  categorySeatTotals.forEach((totalSeats, category) => {
    const existingEfficiency = scenario.workpoints.get(category)?.efficiency || 100;

    // Use .set() to overwrite the entire object
    newWorkpoints.set(category, {
        totalSeats: totalSeats,
        efficiency: existingEfficiency
    });

    console.log("Efficiency for ", category, ": ", existingEfficiency)
    console.log("Total Seats for ", category, ": ", totalSeats)
    console.log("What's being added to totalworkpoints ", Math.round(totalSeats * existingEfficiency / 100))

    scenario.totalWorkpoints += Math.round(totalSeats * existingEfficiency / 100);
  });

  // Step 4: Remove categories from newWorkpoints without active spaces
  for (let [category] of newWorkpoints) {
    if (category !== "Individual" && category !== "Collaboration" && !updatedCategories.has(category)) {
        newWorkpoints.delete(category);
    }
  }

  // Finalize: Replace scenario.workpoints with newWorkpoints
  scenario.workpoints = newWorkpoints;
  scenario.markModified("workpoints");

  //console.log("scenario.workpoints");
  //console.log(scenario.workpoints);

  //console.log("Total Workpoints:");
  //console.log(scenario.totalWorkpoints)

  // Add those spaces to running/dynamic area total
  dynamicArea += restOfSpace;

  scenario.totalArea.net = totalNet;
  scenario.totalArea.usable = totalUsable;
  scenario.totalArea.rentable = dynamicArea

  // Check if categoryTotals is a Map
  if (!scenario.categoryTotals || !(scenario.categoryTotals instanceof Map)) {
    scenario.categoryTotals = new Map();
  }
  
  // Clear all entries except 'Individual' (or just clear for now as per your use case)
  scenario.categoryTotals.clear();

  scenario.categoryTotals.set('Individual', {
    netArea: Math.round(individualNet),
    usableArea: Math.round(individualUsable),
    rentableArea: Math.round(individualSpace)
  });

  // Category Totals
  
  for (let space of turnedOnSpaces) {
    if (!scenario.categoryTotals.get(space.category)) {
      // console.log(`Space Category: ${space.category} not in categoryTotals. Creating it`)
      // If 'Individual' doesn't exist, create it
      scenario.categoryTotals.set(space.category, {
          netArea: 0,
          usableArea: 0,
          rentableArea: 0
      });
    }

    // Initialize category total if it does not exist
    if (!scenario.categoryTotals[space.category]) {
        scenario.categoryTotals[space.category] = {
            netArea: 0,
            usableArea: 0,
            rentableArea: 0
        };
    }

    // Assume these functions modify the space object directly
    getNetArea(space, allocationUnits);
    getUsableArea(space, scenario);
    getRentableArea(space, scenario);

    scenario.categoryTotals.get(space.category).netArea += space.netArea;
    scenario.categoryTotals.get(space.category).usableArea += space.usableArea;
    scenario.categoryTotals.get(space.category).rentableArea += space.rentableArea;
  }

  // Do this to get the size of variable spaces
  turnedOffSpaces.forEach(space => {
    if (space.size.fixed === false) {
      // console.log("Turned off space")
      getSize(space, allocationUnits)
    }
  })

  scenario.markModified("spaces");
  
  // Save result to scenario object
  scenario.dynamicHeadcount = dynamicHeadcount;
  scenario.dynamicArea = dynamicArea;
  await scenario.save()

  return {
      "turnedOnSpaces": turnedOnSpaces,
      "turnedOffSpaces": turnedOffSpaces,
      "workstations": {
          "assigned": assignedWorkstationsObject,
          "shared": sharedWorkstationsObject
      },
      "offices": {
          "assigned": assignedOfficesObject,
          "shared": sharedOfficesObject
      },
      "meetingRooms": {
          "array": meetingRooms,
          "seatTarget": Math.round(individualSeats * designAssumptions.targetCollaborationRatio * designAssumptions.percentEnclosedCollaboration / 100),
          "qty": collabObject.meetingRooms.qty,
          "seats": collabObject.meetingRooms.seats
      },
      "openCollab": {
          "array": openCollab,
          "seatTarget": Math.round(individualSeats * designAssumptions.targetCollaborationRatio) - Math.round(individualSeats * designAssumptions.targetCollaborationRatio * designAssumptions.percentEnclosedCollaboration / 100),
          "qty": collabObject.openCollabs.qty,
          "seats": collabObject.openCollabs.seats
      },
      "programHelper": programHelper,
      "categoriesWithAllOff": categoriesWithAllOff
  }
} 







------------


module.exports.setupDepartmentSeats = async (departments, scenario) => {
  const { dsr, percentAssigned, assignedPercentEnclosed, sharedPercentEnclosed, defaultWorkstation, defaultOffice } = scenario.defaultSeating;

  // let outputDepartments = []
  for (const department of departments) {
    // console.log("Department:")
    // console.log(department)
    if (department.individualWorkSeating.useDefault) {
      if (scenario.designAssumptions.individualAllocation === "Advanced") {
        // Store these in the object just in case
        // department.individualWorkSeating.defaultWorkstation = defaultWorkstation;
        // department.individualWorkSeating.defaultOffice = defaultOffice;
    
        department.individualWorkSeating.dsr = dsr;
        department.individualWorkSeating.percentAssigned = percentAssigned;
    
        const workstationsWithComposition = scenario.spaces.filter(s => s.subcategory === 'Workstation' && (s.individualComposition.assignedComposition > 0 || s.individualComposition.sharedComposition > 0));
        const officesWithComposition = scenario.spaces.filter(s => s.subcategory === 'Office' && (s.individualComposition.assignedComposition > 0 || s.individualComposition.sharedComposition > 0));
    
        const assignedPopulation = Math.ceil(department.planningHeadcount * department.individualWorkSeating.percentAssigned / 100);
        const sharingPopulation = department.planningHeadcount - assignedPopulation;
    
        // console.log("Sharing Population: ", sharingPopulation)
        // console.log("Assigned Population: ", assignedPopulation)
    
        const assignedSeats = assignedPopulation;
        const sharedSeats = Math.floor(sharingPopulation / dsr);
    
        // console.log("Shared Seats: ", sharedSeats)
    
        department.seats.offices.assigned = 0;
        department.seats.workstations.assigned = 0;
    
        department.seats.workstations.shared = 0;
        department.seats.offices.shared = 0;
    
        department.seats.workstations.total = 0;  
        department.seats.offices.total = 0;
    
        department.individualWorkSeating.workstations = [];
        department.individualWorkSeating.offices = [];
    
        let highestWorkstationComposition = { object: defaultWorkstation, totalComposition: 0 };
        let highestOfficeComposition = { object: defaultOffice, totalComposition: 0 };
    
        let assignedPercentEnclosed = 0;
        let sharedPercentEnclosed = 0;
    
        workstationsWithComposition.forEach(space => {
            console.log("Workstation: ", space.fullName)
            const assignedQty = Math.round(assignedSeats * space.individualComposition.assignedComposition / 100);
            const sharedQty = Math.round(sharedSeats * space.individualComposition.sharedComposition / 100);
    
            console.log("Assigned Qty: ", assignedQty)
            console.log("Shared Qty: ", sharedQty)
            
            department.seats.workstations.assigned += assignedQty;
            department.seats.workstations.shared += sharedQty;
            department.seats.workstations.total += (assignedQty + sharedQty);  
            
            const totalComposition = space.individualComposition.assignedComposition + space.individualComposition.sharedComposition;
            console.log("Total Composition: ", totalComposition)
            if (totalComposition > highestWorkstationComposition.totalComposition) {
                highestWorkstationComposition = { object: space, totalComposition: totalComposition };
            }
    
            department.individualWorkSeating.workstations.push({ object: space, assignedQty: assignedQty, sharedQty: sharedQty, totalQty: assignedQty + sharedQty });
        });

        // console.log("Highest workstation: ",highestWorkstationComposition)
    
        officesWithComposition.forEach(space => {
            const assignedQty = Math.round(assignedSeats * space.individualComposition.assignedComposition / 100);
            const sharedQty = Math.round(sharedSeats * space.individualComposition.sharedComposition / 100);
    
            department.seats.offices.assigned += assignedQty;
            department.seats.offices.shared += sharedQty;
            department.seats.offices.total += (assignedQty + sharedQty);
    
            const totalComposition = space.individualComposition.assignedComposition + space.individualComposition.sharedComposition;
            if (totalComposition > highestOfficeComposition.totalComposition) {
                highestOfficeComposition = { object: space, totalComposition: totalComposition };
            }
    
            assignedPercentEnclosed += space.individualComposition.assignedComposition;
            sharedPercentEnclosed += space.individualComposition.sharedComposition;
    
            department.individualWorkSeating.offices.push({ object: space, assignedQty: assignedQty, sharedQty: sharedQty, totalQty: assignedQty + sharedQty });
        });
    
        department.individualWorkSeating.defaultWorkstation = highestWorkstationComposition.object;
        department.individualWorkSeating.defaultOffice = highestOfficeComposition.object;
        
        department.individualWorkSeating.assignedPercentEnclosed = assignedPercentEnclosed;
        department.individualWorkSeating.sharedPercentEnclosed = sharedPercentEnclosed;
    
      } else {
        department.individualWorkSeating.dsr = dsr;
        department.individualWorkSeating.percentAssigned = percentAssigned;
        department.individualWorkSeating.assignedPercentEnclosed = assignedPercentEnclosed;
        department.individualWorkSeating.sharedPercentEnclosed = sharedPercentEnclosed;
        department.individualWorkSeating.defaultWorkstation = defaultWorkstation;
        department.individualWorkSeating.defaultOffice = defaultOffice;

        const sharingPopulation = department.planningHeadcount - Math.ceil(department.planningHeadcount * department.individualWorkSeating.percentAssigned / 100);
        const assignedPopulation = department.planningHeadcount - sharingPopulation;

        const assignedOffices = Math.round(assignedPopulation * (assignedPercentEnclosed / 100));
        const assignedWorkstations = assignedPopulation - assignedOffices;

        department.seats.offices.assigned = assignedOffices;
        department.seats.workstations.assigned = assignedWorkstations;

        const remainingHeadcountForSharing = department.planningHeadcount - assignedOffices - assignedWorkstations;
        const sharedSeats = Math.round(remainingHeadcountForSharing / dsr);
        const sharedWorkstations = Math.round(sharedSeats * (1 - sharedPercentEnclosed / 100));
        let sharedOffices = Math.round(sharedSeats * (sharedPercentEnclosed / 100));
        const checkNumSharedSeats = sharedWorkstations + sharedOffices;
        if (checkNumSharedSeats > (remainingHeadcountForSharing / dsr)) {
          sharedOffices = Math.floor(sharedOffices);
        } else {
          sharedOffices = Math.round(sharedOffices);
        }

        department.seats.workstations.shared = sharedWorkstations;
        department.seats.offices.shared = sharedOffices;

        department.seats.workstations.total = assignedWorkstations + sharedWorkstations;  
        department.seats.offices.total = assignedOffices + sharedOffices;
      }

      // Save each department after modifications are complete
      await department.save();
    } else {
      console.log(department.name, " doesn't use useDefault");
    }
    // outputDepartments.push(department)
  }
  
  scenario.markModified("departments");
  // return outputDepartments;
}