    const mongoose = require('mongoose');
    const Schema = mongoose.Schema
    const passportLocalMongoose = require('passport-local-mongoose')

    // const {
    //     Scenario,
    //   } = require("../models/project");

    const opts = { toJSON: { virtuals: true } };
    // Need this in order to access virtuals in the body

    const UserLogSchema = new Schema({
        user: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            required: true
        },
        timestamp: {
            type: Date,
            default: Date.now,
            required: true
        },
        action: {
            type: String,
            enum: ['login', 'logout', 'password_change', 'project_creation', 'project_deletion', 'status_change', 'profile_update', 'device_swap', 'interview_creation', 'interview_deletion', 'sso_config_change', 'sso_login', 'sso_link'],
            required: true
        },
        details: {
            type: String,
            default: ''
        }
    });
    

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
        ],
        interviewsCreated: {
            type: Number,
            default: 0
        },
        // chats: [
        //     {
        //         type: Schema.Types.ObjectId,
        //         ref: "Interview"
        //     }
        // ],
        maxAllowedUsers: {
            type: Number,
            default: 10,
            required: true
        },
        logo: {
            type: String,
        },
        reportColor: {
            type: String
        },
        onePagerUnit: {
            type: String,
            default: "usable"
        },
        passwordPolicy: {
            enabled: {
                type: Boolean,
                default: true
            },
            expirationDays: {
                type: Number,
                enum: [90, 180, 365],
                default: 90
            }
        },
        sso: {
            enabled: {
                type: Boolean,
                default: false
            },
            provider: {
                type: String,
                enum: ["password", "auth0", "azure", "google", "okta"],
                default: "password"
            },
            config: {
                // Auth0 OIDC
                auth0Domain: String,
                auth0ClientId: String,
                auth0ClientSecret: String,
                // Azure AD
                azureTenantId: String,
                azureClientId: String,
                azureClientSecret: String,
                // Google OAuth
                googleClientId: String,
                googleClientSecret: String,
                googleHdDomain: String,
                // Okta OIDC
                oktaDomain: String,
                oktaClientId: String,
                oktaClientSecret: String,
                oktaAuthServerId: String
            },
            lastModified: Date,
            modifiedBy: {
                type: Schema.Types.ObjectId,
                ref: 'User'
            }
        }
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
        },
        conversations: [
            {
              type: Schema.Types.ObjectId,
              ref: "Conversation",
            },
        ],
        chartHistory: [{ type: String }],
        lastPasswordUpdate: {
            type: Date,
            default: Date.now
        },
        devices: [{
            deviceToken: String,        // Primary identifier (from cookie)
            deviceFingerprint: String,  // Secondary verification
            deviceName: String,         // User-friendly name
            customName: String,        // User-defined name
            lastActivity: Date,
            isActive: Boolean,
            registeredAt: Date,
            userAgent: String          // For auto-naming
        }],
        activeDevice: String,      // Current active device ID
        lastActivity: Date,        // Global user activity
        ssoProfile: {
            provider: {
                type: String,
                enum: ["auth0", "azure", "google", "okta"]
            },
            providerId: String,
            linkedAt: Date,
            lastSSOLogin: Date
        }
    }, opts);

    UserSchema.virtual("fullName").get(function () {
        return this.firstName + " " + this.lastName; 
    })

    UserSchema.virtual("initials").get(function () {
        return this.firstName.charAt(0) + this.lastName.charAt(0);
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
        Company: mongoose.model('Company', CompanySchema),
        UserLog: mongoose.model('UserLog', UserLogSchema)
    } 