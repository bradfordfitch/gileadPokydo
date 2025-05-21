const mongoose = require('mongoose');

const { Scenario } = require("../models/project");
const { Company, User } = require("../models/user");

module.exports.isAssumptionPreset = async (userId, scenarioId) => {

    const user = await User.findById(userId).populate("account")
    // Get account via account id and populate scenarios WITHIN assumptions project
    const account = await Company.findById(user.account._id).populate({
                                                                path: 'assumptions',
                                                                populate: {
                                                                    path: 'scenarios'
                                                                }
                                                            });

    const presets = account.assumptions.scenarios     
    const isAssumptionPreset = presets.some(preset => preset._id.toString() === scenarioId); 

    console.log("isAssumptionPreset:", isAssumptionPreset)
    if (isAssumptionPreset) {
        return true
    } else {
        return false
    }
}