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


// Import the existing models from the models/project.js
const { Scenario } = require('../models/project');  

// Import the seed data from the 'seeds' folder
const spacesData = require('../seeds/spaces');

// Function to create a new scenario with the spaces from spaces.js as initial data
async function createTemplateScenario() {
    try {
        const newScenario = new Scenario();
        newScenario.master = true;
        newScenario.name = "Scenario Default";
        newScenario.spaces = [...spacesData];
        await newScenario.save();
        console.log("Template Scenario created successfully!");
        mongoose.connection.close();  // Close the connection once done
    } catch (error) {
        console.error("Error creating template scenario:", error);
    }
}

// Call the function to create the template scenario
createTemplateScenario();
