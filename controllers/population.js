module.exports.calculatePopulations = (scenario) => {
    console.log("Hit calculate populations")
    let currentPopulation = 0;
    let planningPopulation = 0;
    scenario.departments.forEach(department => {
        currentPopulation += department.currentHeadcount;
        planningPopulation += department.planningHeadcount;
    })
    scenario.currentPopulation = currentPopulation
    scenario.planningPopulation = planningPopulation
}