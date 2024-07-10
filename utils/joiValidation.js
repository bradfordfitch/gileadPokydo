const { projectSchema, scenarioSchema, spaceSchema, departmentSchema, userSchema, editUserSchema, attributeSchema } = require('../schemas')
const ExpressError = require('../utils/fixExpressError.js');

//// PROJECT
const validateProject = (req, res, next) => {
    const { error } = projectSchema.validate(req.body);
  
    if (error) {
      const msg = error.details.map(el => el.message).join(',')
      throw new ExpressError(msg, 400)
    } else {
      next();
    }
  }
  
  //// Scenario
  const validateScenario = (req, res, next) => {
    const { error } = scenarioSchema.validate(req.body);
  
    if (error) {
      const msg = error.details.map(el => el.message).join(',')
      throw new ExpressError(msg, 400) 
    } else {
      next();
    }
  }
  
  //// Space
  const validateSpace = (req, res, next) => {
    const { error } = spaceSchema.validate(req.body);
  
    if (error) {
      const msg = error.details.map(el => el.message).join(',')
      throw new ExpressError(msg, 400) 
    } else {
      next();
    }
  }
  
  //// Department
  const validateDepartment = (req, res, next) => {
    const { error } = departmentSchema.validate(req.body);
  
    if (error) {
      const msg = error.details.map(el => el.message).join(',')
      throw new ExpressError(msg, 400) 
    } else {
      next();
    }
  }
  
  //// User
  const validateUser = (req, res, next) => {
    const { error } = userSchema.validate(req.body);
  
    if (error) {
      const msg = error.details.map(el => el.message).join(',')
      throw new ExpressError(msg, 400) 
    } else {
      next();
    }
  }

  //// EDIT User
  const validateEditedUser = (req, res, next) => {
    const { error } = editUserSchema.validate(req.body);
  
    if (error) {
      const msg = error.details.map(el => el.message).join(',')
      throw new ExpressError(msg, 400) 
    } else {
      next();
    }
  }

  //// Attribute
  const validateAttribute = (req, res, next) => {
    const { error } = attributeSchema.validate(req.body);
  
    if (error) {
      const msg = error.details.map(el => el.message).join(',')
      throw new ExpressError(msg, 400) 
    } else {
      next();
    }
  }

  module.exports = {
    validateProject,
    validateScenario,
    validateSpace,
    validateDepartment,
    validateUser,
    validateEditedUser,
    validateAttribute
};