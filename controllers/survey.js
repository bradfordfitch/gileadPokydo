const mongoose = require('mongoose');

const { Survey, QuestionOption, Question, Policy, Scenario } = require("../models/project");

module.exports.createPolicySurvey = async (scenarioId) => {
    try {
        const scenario = await Scenario.findById(scenarioId);

        if (!scenario) {
            return res.status(404).send("Scenario not found");
        }

        // Create Policies
        let viablePolicies =  []

        const fullTimeInOfficeObject = {
            shortName: "Full Time In-Office",
            description: "Employees are expected to come into the office 5 days per week.",
        }

        const fullTimeInOffice = new Policy(fullTimeInOfficeObject)
        viablePolicies.push(fullTimeInOffice)
        

        const fullEmployeeChoiceObject = {
            shortName: "Full Employee Choice",
            description: "Employees can come in as much or as little as they want to the office.",
        }

        const fullEmployeeChoice = new Policy(fullEmployeeChoiceObject)
        viablePolicies.push(fullEmployeeChoice)

        const minDaysObject = {
            shortName: "Min. days in Office",
            description: "Employees must come into the office a certain number of days (ex: they must come to the office 3 days per week but the employee chooses what days those are).",
        }

        const minDays = new Policy(minDaysObject)
        viablePolicies.push(minDays)

        const specificDaysAndMinDaysObject = {
            shortName: "Specific Days + Min. Days in Office",
            description: "Employees must come in on certain days of the week plus more days of the week of their choice (ex: they must be in on tuesdays and thursdays plus a third day of the week of their choice).",
        }

        const specificDaysAndMinDays = new Policy(specificDaysAndMinDaysObject)
        viablePolicies.push(specificDaysAndMinDays)

        const specificDaysAndMinDaysWithShiftObject = {
            shortName: "Specific Days + Min. Days in Office (Shifted)",
            description: "Employees must come in on certain days of the week (these days are staggered by certain departments) plus more days of the week of their choice (ex: they must be in on tuesdays and thursdays plus a third day of the week of their choice).",
            isShifted: true
        }

        const specificDaysAndMinDaysWithShift = new Policy(specificDaysAndMinDaysWithShiftObject)
        viablePolicies.push(specificDaysAndMinDaysWithShift)

        const specificDaysOnlyObject = {
            shortName: "Specific Days In-Office (Shifted)",
            description: "Employees must come in on certain days of the week.",
        }

        const specificDaysOnly = new Policy(specificDaysOnlyObject)
        viablePolicies.push(specificDaysOnly)

        const specificDaysOnlyWithShiftObject = {
            shortName: "Specific Days In-Office",
            description: "Employees must come in on certain days of the week (these days are staggered by certain departments).",
            isShifted: true
        }

        const specificDaysOnlyWithShift = new Policy(specificDaysOnlyWithShiftObject)
        viablePolicies.push(specificDaysOnlyWithShift)

        // Create Survey Questions
        


        // Throw everything into a survey object
        let surveyObject = {
            // currentQuestion: ,
            // lastQuestion: ,
            questions: questionsObject,
            viablePolicies: viablePolicies,
            nonViablePolicies: [],
            selectedPolicy: 
        }

        const survey = new Survey(surveyObject);
    } catch (error) {
        console.error("Error creating policy survey")
        res.status(500).send("Error creating policy survey");
    }
}