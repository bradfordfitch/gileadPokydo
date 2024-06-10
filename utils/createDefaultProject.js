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

const { Project, Scenario } = require('../models/project');

async function createDefaultProject() {
    const defaultProject = new Project({
        name: 'Default',
        description: 'Master Project for default scenarios',
        // ... any other default values you want
    });
    await defaultProject.save();
    console.log('Default project created:', defaultProject);
}

createDefaultProject();

/////////



async function associateMasterScenario() {
    // Find the default project and master scenario
    const defaultProject = await Project.findOne({ name: 'Default' });
    const masterScenario = await Scenario.findOne({ master: true });

    if (!masterScenario || !defaultProject) {
        console.error('Master scenario or default project not found!');
        return;
    }

    // Associate the master scenario with the default project
    defaultProject.scenarios.push(masterScenario);
    await defaultProject.save();

    console.log('Master scenario associated with the default project');
}

associateMasterScenario();
