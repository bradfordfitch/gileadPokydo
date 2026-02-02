// const { kStringMaxLength } = require('buffer');
const { type } = require("jquery");
const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const opts = { toJSON: { virtuals: true } };
// Need this in order to access virtuals in the body

const imageSchema = new Schema({
  url: {
      type: String,
      required: true
  },
  filename: {
      type: String,
      required: true
  },
  hash: {
      type: String,
      required: true,
      unique: true // Ensure the hash is unique to prevent duplicate entries
  },
  referenceCount: {
      type: Number,
      default: 1
  }
});

const attributeSchema = new Schema({
  name: { type: String, required: true },
  category: { type: String, required: true },
  qty: { type: Number, default: 1 },
  price: { type: Number, default: 0 },
  link: String,
  notes: String,
  images: [
    {
      url: String, 
      filename: String,
      hash: String
    }
  ]
});

const allocationSchema = new Schema({
  x: { type: Number, default: 1 },
  y: Number,
  composition: Number,
  allocationUnit: {
    type: String,
    enum: ["individual seats", "headcount", "sharing population", "building", "floors", "specific departments"],
  },
  round: {
    type: String,
    enum: ["Up", "Down", "Nearest"],
    default: "Nearest"
  },
  specificDepartments: [String]
});

const sizeSchema = new Schema({
  size: Number,
  min: Number,
  max: Number,
  fixed: { type: Boolean, default: true, required: true },
  variableSize: allocationSchema,
  unitOfMeasurement: {
    type: String,
    enum: ["Square Feet", "Square Meters"],
    required: true,
  },
  dimensionL: Number,
  dimensionW: Number
});

sizeSchema.virtual("dimension").get(function () {
  if (this.dimensionL && this.dimensionW) {
    if (this.unitOfMeasurement === "Square Feet") {
      return this.dimensionL+"'"+" x "+this.dimensionW+"'";
    } else {
      return this.dimensionL+"m"+" x "+this.dimensionW+"m";
    }
  } else {
    return ''
  }
});

allocationSchema.virtual("multiplier").get(function () {
  if (this.x && this.y) {
    return this.x / this.y;
  }
});

// allocationSchema.virtual('formattedSpecificDepartments').get(function() {
//   return this.specificDepartments.join(', ');
// });

const minimumThresholdSchema = new Schema({
  min: Number,
  unit: {
    type: String,
    enum: [
      "total square Feet",
      "total square Meters",
      "total popululation",
      "sharing population",
    ],
  },
});

const spaceSchema = new Schema(
  {
    include: Boolean,
    name: { type: String, required: true },
    category: { type: String, required: true },
    subcategory: String,
    style: String,
    attributes: [attributeSchema],
    openEnclosed: {
      type: String,
      enum: ["Open", "Enclosed"],
      required: true,
    },
    description: String,
    size: sizeSchema,
    seats: Number,
    onByDefault: { type: Boolean, default: true, required: true },
    qty: {
      initialQty: Number,
      escalations: { type: Number, default: 0 },
    },
    minimumThreshold: minimumThresholdSchema,
    primaryAllocation: allocationSchema,
    alternativeAllocation: allocationSchema,
    allocationMethod: {type: String, enum: ['Standard', 'Advanced'], default: 'Standard'},
    composition: { type: Number, default: 0 },
    // adjustedComposition: { type: Number, default: 0 },
    usePrimary: { type: Boolean, default: true, required: true },
    netArea: { type: Number, default: 0, required: true },
    usableArea: { type: Number, default: 0, required: true },
    rentableArea: { type: Number, default: 0, required: true },
    individualComposition: {
      assignedComposition: {type: Number, default: 0},
      sharedComposition: {type: Number, default: 0}
    },
    signals: {
        positive: {
            high: { type: [String], default: [] },
            medium: { type: [String], default: [] },
            low: { type: [String], default: [] }
        },
        negative: {
            high: { type: [String], default: [] },
            medium: { type: [String], default: [] },
            low: { type: [String], default: [] }
        }
    },
    sizeRequirements: {
        minSf: { type: Number, default: -Infinity },
        maxSf: { type: Number, default: Infinity },
        minHc: { type: Number, default: -Infinity },
        maxHc: { type: Number, default: Infinity }
    },
    inPlayForConditional: { type: Boolean, default: false }
  },
  opts
);

spaceSchema.virtual("hasSignals").get(function () {
  const signals = this.signals;
  if (!signals) return false;
  const levels = ["high", "medium", "low"];
  for (const polarity of ["positive", "negative"]) {
    for (const level of levels) {
      if (Array.isArray(signals[polarity]?.[level]) && signals[polarity][level].length > 0) {
        return true;
      }
    }
  }
  return false;
});



spaceSchema.virtual("specialtySpaceDescription").get(function () {
  if (this.usePrimary === true) {
    if (!this.primaryAllocation || typeof this.primaryAllocation !== 'object') {
      return "Primary allocation not defined";
    }
    const { x, y, allocationUnit } = this.primaryAllocation;
    if (x !== undefined && y !== undefined && allocationUnit) {
        return `${x} ${this.name} for every ${y} employees in specific departments`;
    } else {
        return "Primary allocation incomplete";
    }
  } else {
    if (!this.alternativeAllocation || typeof this.alternativeAllocation !== 'object') {
      return "Alternative allocation not defined";
    }
    const { x, y, allocationUnit } = this.alternativeAllocation;
    if (x !== undefined && y !== undefined && allocationUnit) {
        return `${x} ${this.name} for every ${y} employees in specific departments`;
    } else {
        return "Alternative allocation incomplete";
    }
  }
});

// spaceSchema.virtual("primaryAllocationDescription").get(function () {
//     return `${this.primaryAllocation.x} for every ${this.primaryAllocation.y} ${this.primaryAllocation.allocationUnit}`;
// });

// spaceSchema.virtual("alternativeAllocationDescription").get(function () {
//     return `${this.alternativeAllocation.x} for every ${this.alternativeAllocation.y} ${this.alternativeAllocation.allocationUnit}`;
// });

spaceSchema.virtual("primaryAllocationDescription").get(function () {
  if (!this.primaryAllocation || typeof this.primaryAllocation !== 'object') {
      return "Primary allocation not defined";
  }
  const { x, y, allocationUnit } = this.primaryAllocation;
  if (x !== undefined && y !== undefined && allocationUnit) {
      return `${x} for every ${y} ${allocationUnit}`;
  } else {
      return "Primary allocation incomplete";
  }
});

spaceSchema.virtual("alternativeAllocationDescription").get(function () {
  if (!this.alternativeAllocation || typeof this.alternativeAllocation !== 'object') {
      return "Alternative allocation not defined";
  }
  const { x, y, allocationUnit } = this.alternativeAllocation;
  if (x !== undefined && y !== undefined && allocationUnit) {
      return `${x} for every ${y} ${allocationUnit}`;
  } else {
      return "Alternative allocation incomplete";
  }
});

spaceSchema.virtual("collabCompositionDescription").get(function () {
  if (!this.composition) {
      return "Missing composition info";
  }

  if (this.openEnclosed === "Open") {
    return `${this.composition}% of open collaboration seats`;
  } else {
    return `${this.composition}% of meeting room seats`;
  }
});

spaceSchema.virtual("workpointDescription").get(function () {
  if (!this.composition) {
      return "Missing composition info";
  }

  return `${this.composition}% of ${this.category} workpoints using workpoint coverage`
});


spaceSchema.virtual("finalQty").get(function () {
  if (this.qty.initialQty != null && this.qty.escalations != null) {
    return this.qty.initialQty + this.qty.escalations;
  } else {
    // If initialQty is not set, return 0
    return 0;
  }
});

// spaceSchema.virtual("netArea").get(function () {  
//   if (this.qty.initialQty && this.size.size) {
//     return Math.round(this.finalQty * this.size.size);
//   }
// });

spaceSchema.virtual("fullName").get(function () {
  let parts = [];

  if (this.size && this.size.dimensionL && this.size.dimensionW) {
    const combinedDimensions = this.size.dimensionL + 'x' + this.size.dimensionW
    parts.push(combinedDimensions);
  }

  if (this.style) {
    parts.push(this.style);
  }

  if (this.name) {
    parts.push(this.name);
  }

  return parts.join(" ");
});

const growthSchema = new Schema({
  typeOfGrowth: {
    type: String,
    enum: ["Straight-Line", "Compounding", "Manual", "No Growth"],
    default: "No Growth",
  },
  growthRate: Number,
  // Need a final headcount virtual in departmentSchema
});

const advancedSeatsSchema = new Schema({
  object: spaceSchema,
  assignedQty: {
    type: Number,
    default: 0
  },
  sharedQty: {
    type: Number,
    default: 0
  },
  totalQty: {
    type: Number,
    default: 0
  },
  assignedComposition: {
    type: Number,
    default: 0
  },
  sharedComposition: {
    type: Number,
    default: 0
  }
}, { _id: false });

const departmentSchema = new Schema(
  {
    name: String,
    role: String,
    currentHeadcount: Number,
    planningHeadcount: Number,
    plusMinus: Number,
    growth: growthSchema,
    individualWorkSeating: {
      useDefault: Boolean,
      dsr: Number,
      percentAssigned: Number,
      assignedPercentEnclosed: Number,
      sharedPercentEnclosed: Number,
      defaultWorkstation: spaceSchema,
      defaultOffice: spaceSchema,
      workstations: {
        type: [advancedSeatsSchema],
        default: []
      },
      offices: {
        type: [advancedSeatsSchema],
        default: []
      },
      allocateByCount: {
        type: Boolean,
        default: false
      }
    },
    area: {
      workstations: {
        assigned: {
          net: { type: Number, default: 0 },
          usable: { type: Number, default: 0 },
          rentable: { type: Number, default: 0 },
        },
        shared: {
          net: { type: Number, default: 0 },
          usable: { type: Number, default: 0 },
          rentable: { type: Number, default: 0 },
        },
      },
      offices: {
        assigned: {
          net: { type: Number, default: 0 },
          usable: { type: Number, default: 0 },
          rentable: { type: Number, default: 0 },
        },
        shared: {
          net: { type: Number, default: 0 },
          usable: { type: Number, default: 0 },
          rentable: { type: Number, default: 0 },
        },
      },
      total: {
        net: { type: Number, default: 0 },
        usable: { type: Number, default: 0 },
        rentable: { type: Number, default: 0 },
      }
    },
    seats: {
      workstations : {
        assigned: { type: Number, default: 0 },
        shared: { type: Number, default: 0 },
        total: { type: Number, default: 0 }
      },
      offices: {
        assigned: { type: Number, default: 0 },
        shared: { type: Number, default: 0 },
        total: { type: Number, default: 0 }
      }
    }
  },
  opts
);

departmentSchema.virtual("fullName").get(function () {
  let fullName = this.name;

  if (this.role) {
    fullName = this.name + " (" + this.role + ")"
  }
  
  return (fullName);
});

departmentSchema.virtual("sharingPopulation").get(function () {
  return (
    this.planningHeadcount -
    Math.ceil(this.planningHeadcount * (this.individualWorkSeating.percentAssigned / 100))
  );
});

departmentSchema.virtual("assignedPopulation").get(function () {
  return this.planningHeadcount - this.sharingPopulation;
});

// Survey Stuff

const policySchema = new Schema ({
  shortName: String,
  description: String,
  isViable: {
    type: Boolean,
    default: true
  },
  isShifted: {
    type: Boolean,
    default: false
  },
  isSelected: {
    type: Boolean,
    default: false
  },
  mustBeInOfficePop: {
    type: Number,
    default: 0
  }
})

// const questionOptionSchema = new Schema ({
//   label: String,
//   value: String,
//   isSelected: {
//     type: Boolean,
//     default: false
//   },
//   nextQuestion: Number,
//   isFinal: {
//     type: Boolean,
//     default: false
//   },
//   nonviablePolicies: [policySchema] 
// })

// const questionSchema = new Schema ({
//   qId: Number,
//   question: String,
//   options: [questionOptionSchema],
//   isVisible: {
//     type: Boolean,
//     default: false
//   },
//   scale: {
//     type: String,
//     enum: ["selectOne", "selectMultiple", "percent"]
//   }
// })

// const surveySchema = new Schema ({
//   currentQuestion: questionSchema,
//   lastQuestion: questionSchema,
//   questions: [questionSchema],
//   viablePolicies: [policySchema],
//   nonViablePolicies: [policySchema],
//   selectedPolicy: policySchema
// })

const defaultSeatsSchema = new Schema({
  dsr: { type: Number, default: 1.0 },
  percentAssigned: Number,
  assignedPercentEnclosed: Number,
  sharedPercentEnclosed: Number,
  defaultWorkstation: spaceSchema,
  defaultOffice: spaceSchema,
});

const addressSchema = new Schema({
  addressLine1: String,
  addressLine2: String,
  city: String,
  state: String,
  zip: Number,
  country: String
});

const colorSchema = new Schema({
  category: String,
  color: String
})

const orderSchema = new Schema({
  category: String,
  order: Number
})

const shiftSchema = new Schema({
  portion: Number,
  mon: {type: Boolean, default: false},
  tues: {type: Boolean, default: false},
  wed: {type: Boolean, default: false},
  thur: {type: Boolean, default: false},
  fri: {type: Boolean, default: false}
})

const areaSchema = new Schema({
  netArea: Number,
  usableArea: Number,
  rentableArea: Number
}, { _id: false }); // No _id for subdocuments

const seatingSchema = new Schema({
  name: String,
  size: Number,
  id: String,
  qty: Number
}, { _id: false }); // Define seating sub-schema without _id

const workpointSchema = new Schema({
  totalSeats: {type: Number, default: 0},
  efficiency: {type: Number, default: 100},
  workpointCoverageIndex: {type: Number, default: 20},
  useCoverage: {type: Boolean, default: true}
}, { _id: false })

const testFitSchema = new Schema({
  name: { type: String, required: true },
  description: String,
  sourceScenario: {
    type: Schema.Types.ObjectId,
    ref: "Scenario",
    required: true
  },
  dateCreated: { type: Date, default: Date.now },
  favorited: {type: Boolean, default: false},
  
  // Snapshot key parameters at creation time
  sourceSnapshot: {
    name: String,
    flow: String, // "Headcount" or "Area"
    planningPopulation: Number,
    sharingPopulation: Number, // Added
    unitOfMeasurement: {
      type: String,
      enum: ["Square Feet", "Square Meters"],
    },
    totalArea: {
      net: Number,
      usable: Number,
      rentable: Number
    }
  },
  
  // Store these separately so they CAN be tweaked during test fit
  designFactors: {
    openCirculation: Number,
    enclosedCirculation: Number, 
    lossFactor: Number,
    numFloors: Number,
  },
  
  // Individual spaces organized by department for easy rendering
  individualSpaces: [{
    departmentId: String,
    departmentName: String,
    roleName: String,
    planningHeadcount: Number,
    
    // Group workstations and offices together
    workstations: [{
      spaceId: String,
      name: String,
      size: Number,
      assignmentType: String, // "assigned" or "shared"
      baseQty: Number,
      adjustment: Number,
      finalQty: Number,
      areas: {
        net: Number,
        usable: Number,
        rentable: Number
      }
    }],
    
    offices: [{
      spaceId: String,
      name: String,
      size: Number,
      assignmentType: String, // "assigned" or "shared"
      baseQty: Number,
      adjustment: Number,
      finalQty: Number,
      areas: {
        net: Number,
        usable: Number,
        rentable: Number
      }
    }],
    
    // Quick access totals for this department
    totals: {
      workstations: {
        assigned: Number,
        shared: Number
      },
      offices: {
        assigned: Number,
        shared: Number
      }
    }
  }],
  
  // All other spaces (non-individual)
  otherSpaces: [{
    spaceId: String,
    category: String,
    subcategory: String,
    name: String,
    size: Number,
    seats: Number,
    openEnclosed: {
      type: String,
      enum: ["Open", "Enclosed"]
    },
    baseQty: Number,
    adjustment: Number,
    finalQty: Number,
    areas: {
      net: Number,
      usable: Number,
      rentable: Number
    }
  }],
  
  // Overall totals
  totals: {
    headcount: Number,
    individualSeats: {
      workstations: {
        assigned: Number,
        shared: Number,
        total: Number
      },
      offices: {
        assigned: Number,
        shared: Number,
        total: Number
      }
    },
    collaboration: {
      seats: {
        enclosed: Number,
        open: Number,
        total: Number
      },
      settings: {
        enclosed: Number,
        open: Number,
        total: Number
      }
    },
    area: {
      net: Number,
      usable: Number,
      rentable: Number
    }
  },
  
  // Comparison metrics
  metrics: {
    areaVariance: {
      net: {
        type: Number,
        default: 0
      },
      usable: {
        type: Number,
        default: 0
      },
      rentable: {
        type: Number,
        default: 0
      }
    },
    scenarioModifiedSinceCreation: {
      type: Boolean,
      default: false
    },
    fitStatus: {
      type: String,
      enum: ['under', 'optimal', 'over'],
      default: 'optimal'
    },
    // KPIs
    kpis: {
      sharingRatio: Number, // People / Seats
      sharingRatioForSharingPop: Number, // (shared seats) / (sharing population only)
      collaborationRatio: Number, // (all collab seats) / (individual seats)
      enclosedCollaborationRatio: Number, // (meeting room seats) / (individual seats)
      sfPerPerson: {
        net: Number, // net area / planning population
        usable: Number, // usable area / planning population
        rentable: Number // rentable area / planning population
      },
      sfPerSeat: {
        net: Number, // net area / total seats
        usable: Number, // usable area / total seats
        rentable: Number // rentable area / total seats
      }
    }
  }
});

const scenarioSchema = new Schema({
    name: { type: String, required: true },
    master: { type: Boolean, default: false },
    flow: {
      type: String,
      enum: ["Headcount", "Area"],
      required: true,
    },
    spaces: [spaceSchema],
    attributes: [attributeSchema],
    originalAssumptions: { type: String, required: false },
    designAssumptions: {
      unitOfMeasurement: {
        type: String,
        enum: ["Square Feet", "Square Meters"],
        required: false
      },
      openCirculation: { type: Number, required: true, default: 35 },
      enclosedCirculation: { type: Number, required: true, default: 25 },
      lossFactor: { type: Number, required: true, default: 15 },
      numFloors: { type: Number, required: true, default: 1 },
      collaborationAllocation: {
        type: String,
        enum: ["Allocation Ratio", "Target Collaboration Ratio"],
        default: "Allocation Ratio"
      },
      individualAllocation: {
        type: String,
        enum: ["Standard", "Advanced"],
        default: "Standard"
      },
      targetCollaborationRatio: { type: Number, default: 0.8 },
      percentEnclosedCollaboration: { type: Number, default: 60 },
      planningMethodology: {
        type: String,
        enum: ["Standard", "Advanced"],
        default: "Standard"
      },
      planningShowUpRate: { type: Number, default: 60 }
    },
    defaultSeating: defaultSeatsSchema,
    departments: [
      {
        type: Schema.Types.ObjectId,
        ref: "Department",
      },
    ],
    planningPopulation: { type: Number, default: 0 },
    currentPopulation: { type: Number, default: 0 },
    sharingPopulation: {type: Number, default: 0},
    totalArea: {
      net: { type: Number, default: 0 },
      usable: { type: Number, default: 0 },
      rentable: { type: Number, default: 0 },
    },
    description: { type: String, default: "" },
    targetArea:  {
      area: Number,
      unit: {
        type: String,
        enum: ["Square Feet", "Square Meters"],
        default: "Square Feet"
      }
    },
    categoryTotals: {
      type: Map,
      of: areaSchema // Keys are space categories, and values are area objects
    },
    workstations: {
      type: Map,
      of: seatingSchema
    },
    offices: {
      type: Map,
      of: seatingSchema
    },
    workpoints: {
      type: Map,
      of: workpointSchema
    },
    totalWorkpoints: Number,
    dynamicArea: Number,
    dynamicHeadcount: Number,
    dynamicSeats: Number,
    summaryStats: {
      workstations: {
        assigned: { type: Number, default: 0 },
        shared: { type: Number, default: 0 },
        all:  { type: Number, default: 0 }
      },
      offices: {
        assigned: { type: Number, default: 0 },
        shared: { type: Number, default: 0 },
        all:  { type: Number, default: 0 }
      },
      meetingRooms: {
        settings: { type: Number, default: 0 },
        seats: { type: Number, default: 0 }
      },
      openCollabs: {
        settings: { type: Number, default: 0 },
        seats: { type: Number, default: 0 }
      }
    },
    collaborationInfo : {
      meetingRooms: {
        targeting: { type: Number, default: 0 },
        actual: { type: Number, default: 0 }
      },
      openCollaboration: {
        targeting: { type: Number, default: 0 },
        actual: { type: Number, default: 0 }
      },
      total: {
        targeting: { type: Number, default: 0 },
        actual: { type: Number, default: 0 }
      }
    },
    dateCreated: { type: Date, default: Date.now },
    favorited: { type: Boolean, default: false },
    categoryColors: [colorSchema],
    categoryOrder: [orderSchema],
    financials: {
      rentalRate: { type: Number, default: 0 },
      leaseTerm: { type: Number, default: 0 },
      costToBuild: { type: Number, default: 0 },
      attributes: { type: Number, default: 0 },
      totalCost: { type: Number, default: 0 },
      currencySymbol: { type: String, default: '$' }
    },
    category: { type: String },
    sharing: {
      sharingEnabled: { type: Boolean, default: false },
      password:  { type: String }
    },
    currentUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    dueDate: {
      type: Date,
      default: null
    },
    policySurvey: {
      policy: {
        type: String,
        enum: ["fullTimeInOffice", "fullEmployeeChoice", "minDays", "specificDaysAndMinDays", "specificDaysOnly"]
      },
      policyVariation: {
        type: String,
        enum: ["overallPeak", "dotwPeak", 'none'],
        default: 'none'
      },
      hasShift: {
        type: Boolean,
        default: false
      },
      inputs: {
        avgShowUp: {type: Number, default: 70 },
        sdShowUp: {type: Number, default: 15 },
        riskThreshold: {type: Number, default: 95 },
        rawPeak: {type: Number, default: 60 },
        dotwPeak: {
          mon: {
            include: {type: Boolean, default: true},
            value: {type: Number, default: 60 }
          },
          tues: {
            include: {type: Boolean, default: true},
            value: {type: Number, default: 60 }
          },
          wed: {
            include: {type: Boolean, default: true},
            value: {type: Number, default: 60 }
          },
          thur: {
            include: {type: Boolean, default: true},
            value: {type: Number, default: 60 }
          },
          fri: {
            include: {type: Boolean, default: true},
            value: {type: Number, default: 60 }
          }
        },
        wfhPreference: {
          zeroDays: {type: Number, default: 15 },
          oneDay: {type: Number, default: 10 },
          twoDays: {type: Number, default: 15 },
          threeDays: {type: Number, default: 15 },
          fourDays: {type: Number, default: 10 },
          fiveDays: {type: Number, default: 35 },
        },
        shifts: [shiftSchema],
        compliance: {type: Number, default: 100 },
        minDays: {type: Number, default: 2 }
      }
    },
    testFits: [{
      type: Schema.Types.ObjectId,
      ref: "TestFit"
    }]
  },
  opts
);



scenarioSchema.virtual("populationPlusMinus").get(function () {
  return this.planningPopulation - this.currentPopulation;
});

// Methods
scenarioSchema.methods.calculateTotalIndividualSeats = async function () {
  await this.populate("departments");
  return this.departments.reduce((total, department) => {
    return total + department.qtyIndividualSeats;
  }, 0);
};

scenarioSchema.methods.calculateSharingPopulation = async function () {
  await this.populate("departments");
  return this.departments.reduce((total, department) => {
    return total + department.sharingPopulation;
  }, 0);
};

scenarioSchema.virtual("shortGenericUnitOfMeasurement").get(function () {
  const unitOfMeasurement = this.designAssumptions.unitOfMeasurement;
  if (unitOfMeasurement === "Square Meters") {
    return "SqM";
  } else {
    return "SF"
  }
});

scenarioSchema.virtual("shortRentableUnitOfMeasurement").get(function () {
  const unitOfMeasurement = this.designAssumptions.unitOfMeasurement;
  if (unitOfMeasurement === "Square Meters") {
    return "RSqM";
  } else {
    return "RSF"
  }
});

scenarioSchema.virtual("shortUsableUnitOfMeasurement").get(function () {
  const unitOfMeasurement = this.designAssumptions.unitOfMeasurement;
  if (unitOfMeasurement === "Square Meters") {
    return "USqM";
  } else {
    return "USF"
  }
});

scenarioSchema.virtual("shortNetUnitOfMeasurement").get(function () {
  const unitOfMeasurement = this.designAssumptions.unitOfMeasurement;
  if (unitOfMeasurement === "Square Meters") {
    return "NSqM";
  } else {
    return "NSF"
  }
});

const measureSchema = new Schema({
  measureId: { type: String, required: true },
  name: { type: String, required: true },
  category: { type: String, required: true },
  isEnabled: { type: Boolean, required: true, default: false },
  order: { type: Number, required: true },
  currentState: { type: String }
})

const projectSchema = new Schema(
  {
    users: [
      {
        type: Schema.Types.ObjectId,
        ref: "User"
      }
    ],
    dateCreated: { type: Date, default: Date.now }, 
    datePlanning: { type: Date, required: true },
    currentLeaseExpiration: { type: Date },
    currentRentable: { type: Number },
    currentNumFloors: { type: Number },
    currency: { type: String, default: '$' },
    leaseTerm: { type: Number },
    phase: {
      type: String,
      enum: ["planning", "construction", "completed"],
      default: "planning",
      required: true
    },
    planningPhase : {
      type: String,
      enum: ["Programming", "Test Fitting", "Finalized"],
      default: "Programming"
    },
    scenarios: [
      {
        type: Schema.Types.ObjectId,
        ref: "Scenario",
      },
    ],
    name: { type: String, required: true },
    description: String,
    location: addressSchema,
    master: { type: Boolean, required: true, default: false },
    unitOfMeasurement: {
      type: String,
      enum: ["Square Feet", "Square Meters"],
      default: "Square Feet",
      required: true
    },
    measures: [measureSchema],
    category: { type: String },
    isInterviewPreset: { type: Boolean, default: false }
  },
  opts
);

projectSchema.virtual("futureLeaseExpiration").get(function () {
  // Check if leaseTerm and datePlanning exist
  if (this.leaseTerm && this.datePlanning) {
    // Create a new Date object from datePlanning
    const futureDate = new Date(this.datePlanning);
    // Add the leaseTerm to the year of datePlanning
    futureDate.setFullYear(futureDate.getFullYear() + this.leaseTerm);
    // Return the futureDate in a readable format (optional)
    return futureDate.toISOString().split('T')[0];
  } else {
    // Return an empty string or null if leaseTerm or datePlanning are not set
    return "";
  }
});


// S
projectSchema.virtual("shortRentableUnitOfMeasurement").get(function () {
  const unitOfMeasurement = this.unitOfMeasurement;
  if (unitOfMeasurement === "Square Meters") {
    return "RSqM";
  } else {
    return "RSF"
  }
});

projectSchema.virtual("shortUsableUnitOfMeasurement").get(function () {
  const unitOfMeasurement = this.unitOfMeasurement;
  if (unitOfMeasurement === "Square Meters") {
    return "USqM";
  } else {
    return "USF"
  }
});

projectSchema.virtual("shortNetUnitOfMeasurement").get(function () {
  const unitOfMeasurement = this.unitOfMeasurement;
  if (unitOfMeasurement === "Square Meters") {
    return "NSqM";
  } else {
    return "NSF"
  }
});

projectSchema.virtual("shortGenericUnitOfMeasurement").get(function () {
  const unitOfMeasurement = this.unitOfMeasurement;
  if (unitOfMeasurement === "Square Meters") {
    return "SqM";
  } else {
    return "SF"
  }
});

module.exports = {
  Address: mongoose.model("Address", addressSchema),
  Allocation: mongoose.model("Allocation", allocationSchema),
  MinimumThreshold: mongoose.model("MinimumThreshold", minimumThresholdSchema),
  Size: mongoose.model("Size", sizeSchema),
  Space: mongoose.model("Space", spaceSchema),
  Scenario: mongoose.model("Scenario", scenarioSchema),
  DefaultSeats: mongoose.model("Defaults", defaultSeatsSchema),
  Department: mongoose.model("Department", departmentSchema),
  Project: mongoose.model("Project", projectSchema),
  Attribute: mongoose.model("Attribute", attributeSchema),
  Image: mongoose.model("Image", imageSchema),
  Policy: mongoose.model("Policy", policySchema),
  // Survey: mongoose.model("Survey", surveySchema),
  // QuestionOption: mongoose.model("QuestionOption", questionOptionSchema),
  // Question: mongoose.model("Question", questionSchema),
  Shift: mongoose.model("Shift", shiftSchema),
  TestFit: mongoose.model("TestFit", testFitSchema),
  spaceSchema
};