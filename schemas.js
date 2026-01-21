const baseJoi = require('joi');
const sanitizeHtml = require('sanitize-html');

const extension = (joi) => ({
    type: 'string',
    base: joi.string(),
    messages: {
        'string.escapeHTML': '{{#label}} must not include HTML!'
    },
    rules: {
        escapeHTML: {
            validate(value, helpers) {
                const clean = sanitizeHtml(value, {
                    allowedTags: [],
                    allowedAttributes: {}
                });
                if (clean !== value) return helpers.error('string.escapeHTML', { value })
                return clean;
            }
        }
    }
})

const Joi = baseJoi.extend(extension)

module.exports.projectSchema = Joi.object({
    project: Joi.object({
        dateCreated: Joi.date(),
        datePlanning: Joi.date().required(),
        currentLeaseExpiration: Joi.date().optional().allow(''),
        currentRentable: Joi.number().allow(''),
        currentNumFloors: Joi.number().allow(''),
        name: Joi.string().required().max(50).escapeHTML(),
        category: Joi.string().max(50).allow('').escapeHTML(),
        description: Joi.string().max(500).allow('').escapeHTML(),
        master: Joi.boolean(),
        unitOfMeasurement: Joi.string().required().valid("Square Feet", "Square Meters").escapeHTML(),
        currency: Joi.string().max(3).allow('').escapeHTML(),
        location: Joi.object({
            addressLine1: Joi.string().allow('').max(60).escapeHTML(),
            addressLine2: Joi.string().allow('').max(60).escapeHTML(),
            city: Joi.string().allow('').max(60).escapeHTML(),
            state: Joi.string().allow('').max(60).escapeHTML(),
            zip: Joi.number().allow(''),
            country: Joi.string().allow('').max(60).escapeHTML()
        })
    }).required()
})



module.exports.scenarioSchema = Joi.object({
    scenario: Joi.object({
        name: Joi.string().required().max(60).escapeHTML(),
        flow: Joi.string().required().valid("Headcount", "Area").escapeHTML(),
        targetArea: Joi.object({
            area: Joi.string().optional().allow(null, '')
        }).optional()
    }),
    assumptions: Joi.string().required().escapeHTML(),
    populationType: Joi.string().optional().valid("single", "multiple").escapeHTML(),
    lumpPopulation: Joi.string().optional().allow(null, ''),
    startingLocation: Joi.string().optional().valid("assumptions", "program").escapeHTML()
});


module.exports.spaceSchema = Joi.object({
    space: Joi.object({
        onByDefault: Joi.boolean().required(),
        name: Joi.string().required().max(60).escapeHTML(),
        category: Joi.string().required().max(40).escapeHTML(),
        subcategory: Joi.string().allow('').optional().max(40).escapeHTML(),
        style: Joi.string().allow('').optional().max(60).escapeHTML(),
        description: Joi.string().allow('').optional().max(800).escapeHTML(),
        openEnclosed: Joi.string().required().valid("Open", "Enclosed").escapeHTML(),
        seats: Joi.number().min(0).optional().allow(null, ''),
        size: Joi.object({
            size: Joi.number().optional().allow('').min(0),
            dimensionL: Joi.number().allow('').optional(),
            dimensionW: Joi.number().allow('').optional(),
            min: Joi.number().optional().min(0).allow(''),
            max: Joi.number().optional().min(0).allow(''),
            fixed: Joi.boolean().optional().allow(''),
            variableSize: Joi.object({
                x: Joi.number().min(0).optional().allow(''),
                y: Joi.number().min(0).optional().allow(''),
                allocationUnit: Joi.string().valid("individual seats", "headcount", "sharing population", "building", "floors").optional().escapeHTML()
            })
        }),
        primaryAllocation: Joi.object({
            x: Joi.number().min(0).optional().allow(''),
            y: Joi.number().min(0).optional().allow(''),
            allocationUnit: Joi.string().valid("individual seats", "headcount", "sharing population", "building", "floors", "specific departments").optional().escapeHTML(),
            round: Joi.string().valid("Up", "Down", "Nearest").optional().escapeHTML()
        }).optional(),
        alternativeAllocation: Joi.object({
            x: Joi.number().min(0).optional().allow(''),
            y: Joi.number().min(0).optional().allow(''),
            allocationUnit: Joi.string().valid("individual seats", "headcount", "sharing population", "building", "floors", "specific departments").optional().escapeHTML(),
            round: Joi.string().valid("Up", "Down", "Nearest").optional().escapeHTML()
        }).optional(),
        composition: Joi.number().optional().min(0).allow(''),
        allocationMethod: Joi.string().optional().valid("Standard", "Advanced").escapeHTML()
    }),
    attributes: Joi.array().optional(),
    attributeQuantities: Joi.object().pattern(
        Joi.string(), // The keys are strings representing attribute IDs
        Joi.number().integer().min(1) // The values are integers (quantities), at least 1
    ).optional()
});

module.exports.departmentSchema = Joi.object({
    department: Joi.object({
        name: Joi.string().required().max(50).escapeHTML(), // Department name is a required string
        role: Joi.string().allow('').optional().max(50).escapeHTML(), // Role is an optional string, can be empty
        currentHeadcount: Joi.number().min(0).required(), // Current headcount is a required number, must be zero or positive
        growth: Joi.object({
            typeOfGrowth: Joi.string().valid('Straight-Line', 'Compounding', 'Manual', 'No Growth').required().escapeHTML(), // Growth type is required and must be one of the specified values
            growthRate: Joi.when('typeOfGrowth', {
                is: Joi.string().valid('Straight-Line', 'Compounding', 'Manual'), // If the type of growth is 'Straight-Line', 'Compounding', or 'Manual'
                then: Joi.number().required(), // then growth rate is a required number
                otherwise: Joi.number().optional().allow('') // otherwise, growth rate is optional and can be empty
            })
        })
    }),
    yearRounding: Joi.string().valid("on", "off").optional().escapeHTML()
});

// module.exports.userSchema = Joi.object({
//     user: Joi.object({
//         firstName: Joi.string().required().max(40).escapeHTML(), 
//         lastName: Joi.string().required().max(40).escapeHTML(), 
//         email: Joi.string().email().required().escapeHTML(),
//         password: Joi.string().pattern(new RegExp('^[a-zA-Z0-9!@#$%^&*()_+\\-=\\[\\]{};\'"\\:,.<>?\\/~`|\\\\]{3,30}$'))
//     }),
//     confirmPassword: Joi.string().required()
// });

module.exports.userSchema = Joi.object({
    user: Joi.object({
        firstName: Joi.string().required().max(40).escapeHTML(),
        lastName: Joi.string().required().max(40).escapeHTML(),
        email: Joi.string().email().required().escapeHTML(),
        password: Joi.string().pattern(new RegExp('^[a-zA-Z0-9!@#$%^&*()_+\\-=\\[\\]{};\'"\\:,.<>?\\/~`|\\\\]{3,30}$')),
        admin: Joi.boolean().default(false),
        owner: Joi.boolean().default(false),
        projects: Joi.array().items(Joi.string().pattern(new RegExp('^[a-fA-F0-9]{24}$'))).default([]), // Assuming ObjectId is a 24 character hex string
        status: Joi.string().valid("Active", "Frozen").required().default("Active"),
        company: Joi.string().default("Beta Test"),
        hasProjectCap: Joi.boolean().default(true),
        projectCap: Joi.number().integer().default(10),
        resetPasswordToken: Joi.string().optional(),
        resetPasswordExpires: Joi.date().optional()
    }),
    confirmPassword: Joi.string().required()
});

module.exports.editUserSchema = Joi.object({
    user: Joi.object({
        firstName: Joi.string().required().max(40).escapeHTML(),
        lastName: Joi.string().required().max(40).escapeHTML(),
        email: Joi.string().email().required().escapeHTML(),
        admin: Joi.boolean().default(false),
        owner: Joi.boolean().default(false),
        projects: Joi.array().items(Joi.string().pattern(new RegExp('^[a-fA-F0-9]{24}$'))).default([]), // Assuming ObjectId is a 24 character hex string
        status: Joi.string().valid("Active", "Frozen").required().default("Active"),
        company: Joi.string().default("Beta Test"),
        hasProjectCap: Joi.boolean().default(true),
        projectCap: Joi.number().integer().default(10),
        resetPasswordToken: Joi.string().optional(),
        resetPasswordExpires: Joi.date().optional()
    })
});


module.exports.attributeSchema = Joi.object({
    attribute: Joi.object({
        name: Joi.string().required().max(50).escapeHTML(),
        category: Joi.string().required().max(50).escapeHTML(),
        // qty: Joi.number().optional().allow().min(1),
        price: Joi.number().optional().allow(''),
        link: Joi.string().optional().allow('').escapeHTML(),
        notes: Joi.string().max(250).optional().allow('').escapeHTML()
        
    }),
    associatedSpaces: Joi.array().optional(),
    attributeQuantities: Joi.object().pattern(
        Joi.string(), // The keys are strings representing attribute IDs
        Joi.number().integer().min(1) // The values are integers (quantities), at least 1
    ).optional(),
    image: Joi.array().items(Joi.object({
        url: Joi.string().uri().required(),
        filename: Joi.string().required(),
        hash: Joi.string().required() // Don't forget the hash field if it exists
    })).optional(),
    deleteImages: Joi.array().optional()
});

module.exports.ssoConfigSchema = Joi.object({
    provider: Joi.string().required().valid("password", "auth0", "azure", "google", "okta").escapeHTML(),
    config: Joi.object({
        // Auth0 fields
        auth0Domain: Joi.string().when('...provider', {
            is: 'auth0',
            then: Joi.required(),
            otherwise: Joi.optional().allow('', null)
        }).escapeHTML(),
        auth0ClientId: Joi.string().when('...provider', {
            is: 'auth0',
            then: Joi.required(),
            otherwise: Joi.optional().allow('', null)
        }).escapeHTML(),
        auth0ClientSecret: Joi.string().when('...provider', {
            is: 'auth0',
            then: Joi.required(),
            otherwise: Joi.optional().allow('', null)
        }),
        // Azure AD fields
        azureTenantId: Joi.string().when('...provider', {
            is: 'azure',
            then: Joi.required(),
            otherwise: Joi.optional().allow('', null)
        }).escapeHTML(),
        azureClientId: Joi.string().when('...provider', {
            is: 'azure',
            then: Joi.required(),
            otherwise: Joi.optional().allow('', null)
        }).escapeHTML(),
        azureClientSecret: Joi.string().when('...provider', {
            is: 'azure',
            then: Joi.required(),
            otherwise: Joi.optional().allow('', null)
        }),
        // Google fields
        googleClientId: Joi.string().when('...provider', {
            is: 'google',
            then: Joi.required(),
            otherwise: Joi.optional().allow('', null)
        }).escapeHTML(),
        googleClientSecret: Joi.string().when('...provider', {
            is: 'google',
            then: Joi.required(),
            otherwise: Joi.optional().allow('', null)
        }),
        googleHdDomain: Joi.string().optional().allow('', null).escapeHTML(),
        // Okta fields
        oktaDomain: Joi.string().when('...provider', {
            is: 'okta',
            then: Joi.required(),
            otherwise: Joi.optional().allow('', null)
        }).escapeHTML(),
        oktaClientId: Joi.string().when('...provider', {
            is: 'okta',
            then: Joi.required(),
            otherwise: Joi.optional().allow('', null)
        }).escapeHTML(),
        oktaClientSecret: Joi.string().when('...provider', {
            is: 'okta',
            then: Joi.required(),
            otherwise: Joi.optional().allow('', null)
        }),
        oktaAuthServerId: Joi.string().optional().allow('', null).escapeHTML(),
        // Password policy fields (for password provider)
        passwordPolicyEnabled: Joi.string().optional().valid('true', 'false'),
        passwordPolicyExpiration: Joi.string().optional().valid('90', '180', '365')
    }).when('provider', {
        is: 'password',
        then: Joi.optional(),
        otherwise: Joi.required()
    })
});