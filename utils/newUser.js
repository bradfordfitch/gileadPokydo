const express = require("express");
const path = require("path");
const mongoose = require("mongoose");

// const ejsMate = require("ejs-mate");
// const session = require('express-session');
// const flash = require('connect-flash');
// const methodOverride = require("method-override");
// const ExpressError = require('./utils/ExpressError');

// const User = require('./models/user');

const app = express();

mongoose.connect('mongodb://127.0.0.1:27017/calculator_v2', { useNewUrlParser: true })
    .then(() => {
        console.log("MONGO CONNECTION OPEN!!")
    })
    .catch(err => {
        console.log("OH NO MONGO ERROR!!!!")
        console.log(err)
    })


const db = mongoose.connection;
db.on("error", console.error.bind(console, "connection error:"));
db.once("open", () => {
  console.log("Database connected");
});

const { Project, Department, Scenario, Space, Allocation, MinimumThreshold, Size, Address } = require('../models/project');

const createMockUser = async () => {
    // Generate address data
    const address = new Address({
        addressLine1: "123 Main St",
        addressLine2: "Apt 4B",
        city: "Sample City",
        state: "CA",
        zip: "90210",
        country: "USA"
    });

    await address.save();

    // Generate scenario data
    const scenario = new Scenario({
        designAssumptions: {
            openCirculation: 0.35,
            enclosedCirculation: 0.25,
            lossFactor: 0.15,
            numFloors: 1
        }
    });

    await scenario.save();

    // Generate department data
    const department = new Department({
        name: 'Payroll',
        rollup: 'Accounting',
        currentHeadcount: 500,
        individualWorkSeating: {
            useDefault: true,
            dsr: 5,
            percentEnclosed: 50,
            percentAssignedWorkstations: 50,
            percentAssignedOffices: 50,
            individualSeatsNeeded: 5,
            primaryWorkstation: {
                typeSelected: "6'x6'",
                qty: 5
            },
            primaryOffice: {
                typeSelected: "10'x10'",
                qty: 5
            }
        }
    });

    await department.save();

    // Generate project data
    const project = new Project({
        dateCreated: Date.now(),
        datePlanning: new Date('2024-01-01'),
        name: "Sample Company",
        description: "A mock project for testing purposes.",
        location: address,
        scenarios: [scenario]
    });

    await project.save();

    console.log(`Mock project with ID ${project._id} created.`);
};

const updateExistingDepartments = async () => {
    return Department.updateMany({}, {
        $set: {
            name: "Dummy Name",
            rollup: "Dummy Rollup"
        }
    });
};

createMockUser()
    .then(async () => {
        console.log("Mock user data created.");

        // Now update the existing departments.
        const res = await updateExistingDepartments();
        console.log("Updated", res.nModified, "departments");

        mongoose.connection.close();
    })
    .catch(err => {
        console.log("Error:", err);
        mongoose.connection.close();
    });
