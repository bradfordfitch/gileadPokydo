    const mongoose = require('mongoose');
    const Schema = mongoose.Schema
    const passportLocalMongoose = require('passport-local-mongoose')

    // const {
    //     Scenario,
    //   } = require("../models/project");

    const opts = { toJSON: { virtuals: true } };
    // Need this in order to access virtuals in the body

    const CompanySchema = new Schema({
        name: {
            type: String,
            required: true
        },
        hasProjectCap: {
            type: Boolean,
            default: true 
        },
        projectCap: {
            type: Number,
            default: 10
        },
        status: {
            type: String,
            enum: ["Active", "Frozen"],
            required: true,
            default: "Active"
        },
        assumptions: {
            type: Schema.Types.ObjectId,
            ref: "Project"
        },
        projects: [
            {
                type: Schema.Types.ObjectId,
                ref: "Project"
            }
        ]
    })

    const UserSchema = new Schema({
        firstName: {
            type: String,
            required: true
        },
        lastName: {
            type: String,
            required: true
        },
        email: {
            type: String, 
            required: true,
            unique: true
        },
        admin: {
            type: Boolean,
            default: false
        },
        owner: {
            type: Boolean,
            default: false  
        },
        projects: [
            {
            type: Schema.Types.ObjectId,
            ref: "Project"
            }
        ],
        status: {
            type: String,
            enum: ["Active", "Frozen"],
            required: true,
            default: "Active"
        },
        // company: {
        //     type: String,
        //     default: "Beta Test"  
        // },
        account: {
            type: Schema.Types.ObjectId,
            ref: "Company"
        },
        hasProjectCap: {
            type: Boolean,
            default: true 
        },
        projectCap: {
            type: Number,
            default: 10
        },
        resetPasswordToken: String,
        resetPasswordExpires: Date,
        ipAddress: {
            type: String,
            default: ''
        }
    }, opts);

    UserSchema.virtual("fullName").get(function () {
        return this.firstName + " " + this.lastName; 
    })

    // Static method to get unique non-master projects count for each company
    UserSchema.statics.getUniqueNonMasterProjectsCountByCompany = async function() {
        const users = await this.find({}).populate({
            path: 'projects',
            match: { master: false } // Only include projects where master is false
        });

        const companyProjects = {};

        users.forEach(user => {
            if (!companyProjects[user.company]) {
                companyProjects[user.company] = new Set();
            }
            user.projects.forEach(project => {
                companyProjects[user.company].add(project.toString());
            });
        });

        // Convert the sets to the counts of unique projects
        for (let company in companyProjects) {
            companyProjects[company] = companyProjects[company].size;
        }

        return companyProjects;
    };





    UserSchema.plugin(passportLocalMongoose)

    module.exports = {
        User: mongoose.model('User', UserSchema),
        Company: mongoose.model('Company', CompanySchema)
    } 