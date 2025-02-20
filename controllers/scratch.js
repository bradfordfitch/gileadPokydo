// Advanced Allocation
let assignedSeats;
let sharedSeats;

// let assignedWorkstations = 0
// let sharedWorkstations = 0
// let assignedOffices = 0
// let sharedOffices = 0

const workstationsWithAssignedComposition = spaces.filter(s => s.subcategory === 'Workstation' && s.individualComposition.assignedComposition > 0)
const workstationsWithSharedComposition = spaces.filter(s => s.subcategory === 'Workstation' && s.individualComposition.sharedComposition > 0)
const officesWithAssignedComposition = spaces.filter(s => s.subcategory === 'Office' && s.individualComposition.assignedComposition > 0)
const officesWithSharedComposition = spaces.filter(s => s.subcategory === 'Office' && s.individualComposition.sharedComposition > 0)

if (percentAssigned === 100) {
  assignedPopulation = dynamicHeadcount
  assignedSeats = dynamicHeadcount;
  sharingPopulation = 0
  sharedSeats = 0;

  workstationsWithAssignedComposition.forEach(space => {
    // console.log("Space: ", space.fullName)
    const composition = space.individualComposition.assignedComposition
    const qty = Math.floor(composition / 100 * assignedSeats)
    //console.log("Composition: ", composition)
    //console.log("Qty: ", qty)

    individualSeats += qty
    assignedWorkstationsObject.totalQty += qty
    assignedWorkstationsObject.spaces.push({ object: space, qty: qty })

    individualSpace += space.size.size * qty / (1 - designAssumptions.openCirculation / 100) * (1 + designAssumptions.lossFactor / 100)
  })

  officesWithAssignedComposition.forEach(space => {
    //console.log("Space: ", space.fullName)
    
    const composition = space.individualComposition.assignedComposition
    const qty = Math.ceil(composition / 100 * assignedSeats)

    //console.log("Composition: ", composition)
    //console.log("Qty: ", qty)
    individualSeats += qty
    assignedOfficesObject.totalQty += qty
    assignedOfficesObject.spaces.push({ object: space, qty: qty })

    individualSpace += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100) * (1 + designAssumptions.lossFactor / 100)
  })

  // console.log("Individual Seats: ", individualSeats)
} else {
  assignedPopulation = Math.ceil(dynamicHeadcount * percentAssigned / 100);
  //console.log("assigned population: ", assignedPopulation)
  sharingPopulation = dynamicHeadcount - assignedPopulation;
  //console.log("sharing population: ", sharingPopulation)

  assignedSeats = assignedPopulation;
  //console.log("assignedPopulation: ", assignedSeats)
  sharedSeats = Math.round(sharingPopulation / dsr);
  //console.log("shared seats: ", sharedSeats)

  //console.log("assignedPopulation", assignedPopulation)
  //console.log("sharingPopulation", sharingPopulation)
  //console.log("assignedSeats", assignedSeats)
  //console.log("sharedSeats", sharedSeats)

  workstationsWithAssignedComposition.forEach(space => {
    //console.log("Workstation: ", space.name)
    
    // console.log(space.name)
    const composition = space.individualComposition.assignedComposition / 100
    const qty = Math.floor(composition * assignedSeats)
    // console.log("Qty:", qty)
    

    //console.log("composition", composition)
    //console.log("qty", qty)
    //console.log("*****")

    individualSeats += qty
    assignedWorkstationsObject.totalQty += qty
    assignedWorkstationsObject.spaces.push({ object: space, qty: qty })

    individualSpace += space.size.size * qty / (1 - designAssumptions.openCirculation / 100) * (1 + designAssumptions.lossFactor / 100)
  })

  officesWithAssignedComposition.forEach(space => {
    //console.log("Office: ", space.name)
    // console.log(space.name)
    const composition = space.individualComposition.assignedComposition / 100
    const qty = Math.ceil(composition * assignedSeats)
    // console.log("Qty:", qty)
    
    
    //console.log("composition: ", composition)
    //console.log("qty: ", qty)

    //console.log("*****")

    individualSeats += qty
    assignedOfficesObject.totalQty += qty
    assignedOfficesObject.spaces.push({ object: space, qty: qty })

    individualSpace += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100) * (1 + designAssumptions.lossFactor / 100)
  })

  workstationsWithSharedComposition.forEach(space => {
    //console.log("Workstation: ", space.name)
    // console.log(space.name)
    const composition = space.individualComposition.sharedComposition / 100
    const qty = Math.floor(composition * sharedSeats)

    //console.log("composition: ", composition)
    //console.log("qty: ", qty)

    individualSeats += qty
    sharedWorkstationsObject.totalQty += qty
    sharedWorkstationsObject.spaces.push({ object: space, qty: qty })

    individualSpace += space.size.size * qty / (1 - designAssumptions.openCirculation / 100) * (1 + designAssumptions.lossFactor / 100)
  })

  officesWithSharedComposition.forEach(space => {
    //console.log("Office: ", space.name)
    // console.log(space.name)
    const composition = space.individualComposition.sharedComposition / 100
    const qty = Math.ceil(composition * sharedSeats)
    
    // console.log("Qty:", qty)
    
    //console.log("composition", composition)
    //console.log("qty", qty)
    //console.log("*****")

    individualSeats += qty
    sharedOfficesObject.totalQty += qty
    sharedOfficesObject.spaces.push({ object: space, qty: qty })

    individualSpace += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100) * (1 + designAssumptions.lossFactor / 100)
  })
}

// Add individual space to running/dynamic area total
dynamicArea = individualSpace;

// console.log("Individual Seats: ", individualSeats)
// console.log("Individual Space: ", individualSpace)

allocationUnits['individual seats'] = individualSeats;
allocationUnits['sharing population'] = sharingPopulation;