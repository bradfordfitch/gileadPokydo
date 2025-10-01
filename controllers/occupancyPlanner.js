const jStat = require('jstat');

const calculateOccupancyData_employeeSegmentationSpecificDaysOnly = (wfhPreference, shifts, hasShift, compliance) => {
    console.log("Hit calc occupancy data - specific days only controller");
    // Probability table for different combinations of required middle and edge days
  const probabilityTable = [
    // Zero Required Middle Days
    [
      // Zero Required Edge Days - M0 E0 - Full Employee Choice
      {
        middle: {
          zeroDays: 1, oneDay: 1, twoDays: 1, threeDays: .6667, fourDays: .3333, fiveDays: 0
        },
        edge: {
          zeroDays: 1, oneDay: .5, twoDays: 0, threeDays: 0, fourDays: 0, fiveDays: 0
        }
      },
      // One Required Edge Day - M0 E1
      {
        middle: {
          zeroDays: 1, oneDay: 1, twoDays: .6667, threeDays: .3333, fourDays: 0, fiveDays: 0
        },
        edge: {
          zeroDays: 1, oneDay: 0, twoDays: 0, threeDays: 0, fourDays: 0, fiveDays: 0
        }
      },
      // Two Required Edge Days - M0 E2
      {
        middle: {
          zeroDays: 1, oneDay: .6667, twoDays: .3333, threeDays: 0, fourDays: 0, fiveDays: 0
        },
        edge: {
          zeroDays: 1, oneDay: 1, twoDays: 1, threeDays: 1, fourDays: 1, fiveDays: 1
        }
      }
    ],
    // One Required Middle Day
    [
      // Zero Required Edge Days - M1 E0
      {
        middle: {
          zeroDays: 1, oneDay: 1, twoDays: 1, threeDays: .5, fourDays: 0, fiveDays: 0
        },
        edge: {
          zeroDays: 1, oneDay: .5, twoDays: 0, threeDays: 0, fourDays: 0, fiveDays: 0
        }
      },
      // One Required Edge Day - M1 E1
      {
        middle: {
          zeroDays: 1, oneDay: 1, twoDays: .5, threeDays: 0, fourDays: 0, fiveDays: 0
        },
        edge: {
          zeroDays: 1, oneDay: 0, twoDays: 0, threeDays: 0, fourDays: 0, fiveDays: 0
        }
      },
      // Two Required Edge Days - M1 E2
      {
        middle: {
          zeroDays: 1, oneDay: .5, twoDays: 0, threeDays: 0, fourDays: 0, fiveDays: 0
        },
        edge: {
          zeroDays: 1, oneDay: 1, twoDays: 1, threeDays: 1, fourDays: 1, fiveDays: 1
        }
      }
    ],
    // Two Required Middle Days
    [
      // Zero Required Edge Days - M2 E0
      {
        middle: {
          zeroDays: 1, oneDay: 1, twoDays: 1, threeDays: 0, fourDays: 0, fiveDays: 0
        },
        edge: {
          zeroDays: 1, oneDay: .5, twoDays: 0, threeDays: 0, fourDays: 0, fiveDays: 0
        }
      },
      // One Required Edge Day - M2 E1
      {
        middle: {
          zeroDays: 1, oneDay: 1, twoDays: 0, threeDays: 0, fourDays: 0, fiveDays: 0
        },
        edge: {
          zeroDays: 1, oneDay: 0, twoDays: 0, threeDays: 0, fourDays: 0, fiveDays: 0
        }
      },
      // Two Required Edge Days - M2 E2
      {
        middle: {
          zeroDays: 1, oneDay: 0, twoDays: 0, threeDays: 0, fourDays: 0, fiveDays: 0
        },
        edge: {
          zeroDays: 1, oneDay: 1, twoDays: 1, threeDays: 1, fourDays: 1, fiveDays: 1
        }
      }
    ],
    // Three Required Middle Days
    [
      // Zero Required Edge Days - M3 E0
      {
        middle: {
          zeroDays: 1, oneDay: 1, twoDays: 1, threeDays: 1, fourDays: 1, fiveDays: 1
        },
        edge: {
          zeroDays: 1, oneDay: .5, twoDays: 0, threeDays: 0, fourDays: 0, fiveDays: 0
        }
      },
      // One Required Edge Day - M3 E1
      {
        middle: {
          zeroDays: 1, oneDay: 1, twoDays: 1, threeDays: 1, fourDays: 1, fiveDays: 1
        },
        edge: {
          zeroDays: 1, oneDay: 0, twoDays: 0, threeDays: 0, fourDays: 0, fiveDays: 0
        }
      },
      // Two Required Edge Days - M3 E2 - Five days in office
      {
        middle: {
          zeroDays: 1, oneDay: 1, twoDays: 1, threeDays: 1, fourDays: 1, fiveDays: 1
        },
        edge: {
          zeroDays: 1, oneDay: 1, twoDays: 1, threeDays: 1, fourDays: 1, fiveDays: 1
        }
      }
    ]
  ];

  // Helper function to calculate compliance probability for required days
  const getComplianceProbability = (totalRequiredDays, complianceRate) => ({
    zeroDays: 5 < totalRequiredDays ? complianceRate / 100 : 1,
    oneDay: 4 < totalRequiredDays ? complianceRate / 100 : 1,
    twoDays: 3 < totalRequiredDays ? complianceRate / 100 : 1,
    threeDays: 2 < totalRequiredDays ? complianceRate / 100 : 1,
    fourDays: 1 < totalRequiredDays ? complianceRate / 100 : 1,
    fiveDays: 0 < totalRequiredDays ? complianceRate / 100 : 1
  });

  // Helper function to calculate expected show-up for a day
  const calculateExpectedShowUp = (dayProbability) => {
    return dayProbability['zeroDays'] * wfhPreference['zeroDays'] + 
           dayProbability['oneDay'] * wfhPreference['oneDay'] + 
           dayProbability['twoDays'] * wfhPreference['twoDays'] +
           dayProbability['threeDays'] * wfhPreference['threeDays'] +
           dayProbability['fourDays'] * wfhPreference['fourDays'] +
           dayProbability['fiveDays'] * wfhPreference['fiveDays'];
  };

  // Helper function to count required days for a shift
  const countRequiredDays = (shift) => {
    let requiredMiddleDays = 0;
    let requiredEdgeDays = 0;

    if (shift['mon'] === true) requiredEdgeDays += 1;
    if (shift['tues'] === true) requiredMiddleDays += 1;
    if (shift['wed'] === true) requiredMiddleDays += 1;
    if (shift['thur'] === true) requiredMiddleDays += 1;
    if (shift['fri'] === true) requiredEdgeDays += 1;

    return { requiredMiddleDays, requiredEdgeDays, totalRequiredDays: requiredMiddleDays + requiredEdgeDays };
  };

  // Helper function to get day probabilities for a shift
  const getDayProbabilities = (shift, requiredCounts, middleProbability, edgeProbability, complianceRate) => {
    const { totalRequiredDays } = requiredCounts;
    const complianceProb = getComplianceProbability(totalRequiredDays, complianceRate);

    return {
      mon: shift['mon'] === true ? complianceProb : edgeProbability,
      tues: shift['tues'] === true ? complianceProb : middleProbability,
      wed: shift['wed'] === true ? complianceProb : middleProbability,
      thur: shift['thur'] === true ? complianceProb : middleProbability,
      fri: shift['fri'] === true ? complianceProb : edgeProbability
    };
  };

  let expShowUpMon = 0, expShowUpTues = 0, expShowUpWed = 0, expShowUpThur = 0, expShowUpFri = 0;

  if (hasShift === false || shifts.length === 1) {
    // Single shift or no shift scenario
    const requiredCounts = countRequiredDays(shifts[0]);
    const { requiredMiddleDays, requiredEdgeDays } = requiredCounts;

    const middleProbability = probabilityTable[requiredMiddleDays][requiredEdgeDays]['middle'];
    const edgeProbability = probabilityTable[requiredMiddleDays][requiredEdgeDays]['edge'];

    const dayProbs = getDayProbabilities(shifts[0], requiredCounts, middleProbability, edgeProbability, compliance);

    expShowUpMon = calculateExpectedShowUp(dayProbs.mon);
    expShowUpTues = calculateExpectedShowUp(dayProbs.tues);
    expShowUpWed = calculateExpectedShowUp(dayProbs.wed);
    expShowUpThur = calculateExpectedShowUp(dayProbs.thur);
    expShowUpFri = calculateExpectedShowUp(dayProbs.fri);

  } else {
    // Multiple shifts scenario
    for (let i = 0; i < shifts.length; i++) {
      const requiredCounts = countRequiredDays(shifts[i]);
      const { requiredMiddleDays, requiredEdgeDays } = requiredCounts;

      const middleProbability = probabilityTable[requiredMiddleDays][requiredEdgeDays]['middle'];
      const edgeProbability = probabilityTable[requiredMiddleDays][requiredEdgeDays]['edge'];

      const dayProbs = getDayProbabilities(shifts[i], requiredCounts, middleProbability, edgeProbability, compliance);

      // Get portion for this shift (default to 0 if not provided)
      const portion = shifts[i]['portion'] ? (shifts[i]['portion'] / 100) : 0;

      // Add weighted contribution from this shift
      expShowUpMon += portion * calculateExpectedShowUp(dayProbs.mon);
      expShowUpTues += portion * calculateExpectedShowUp(dayProbs.tues);
      expShowUpWed += portion * calculateExpectedShowUp(dayProbs.wed);
      expShowUpThur += portion * calculateExpectedShowUp(dayProbs.thur);
      expShowUpFri += portion * calculateExpectedShowUp(dayProbs.fri);
    }
  }

  // Find the maximum show-up day
  const max = Math.max(expShowUpMon, expShowUpTues, expShowUpWed, expShowUpThur, expShowUpFri);

  // Calculate sharing ratio
  const sharingRatio = (1 / (max / 100)).toFixed(2);

  // Return the output data
  return {
    max: Math.round(max),
    sharingRatio,
    mon: Math.round(expShowUpMon),
    tues: Math.round(expShowUpTues),
    wed: Math.round(expShowUpWed),
    thur: Math.round(expShowUpThur),
    fri: Math.round(expShowUpFri)
  };
};

const calculateOccupancyData_employeeSegmentationSpecificDaysMinDays = (wfhPreference, shifts, hasShift, compliance, minDays) => {
  console.log("Hit calc occupancy data - specific days with min days controller");
  
    // Generate probability table based on minDays parameter
  const generateProbabilityTable = (minDays, compliance) => {
    const tables = {
      2: [
        // Zero Required Middle Days
        [
          // M0 E0 - Full Employee Choice
          {
            middle: {
              zeroDays: 1, oneDay: 1, twoDays: 1, threeDays: .6667, 
              fourDays: .6667 * compliance / 100, fiveDays: .6667 * compliance / 100
            },
            edge: {
              zeroDays: 1, oneDay: .5, twoDays: 0, threeDays: 0, fourDays: 0, fiveDays: 0
            }
          },
          // M0 E1
          {
            middle: {
              zeroDays: 1, oneDay: 1, twoDays: .6667, threeDays: .3333,
              fourDays: .3333 * compliance / 100, fiveDays: .3333 * compliance / 100
            },
            edge: {
              zeroDays: 1, oneDay: 0, twoDays: 0, threeDays: 0, fourDays: 0, fiveDays: 0
            }
          },
          null // M0 E2 - Not possible
        ],
        // One Required Middle Day
        [
          // M1 E0
          {
            middle: {
              zeroDays: 1, oneDay: 1, twoDays: 1, threeDays: .5,
              fourDays: .5 * compliance / 100, fiveDays: .5 * compliance / 100
            },
            edge: {
              zeroDays: 1, oneDay: .5, twoDays: 0, threeDays: 0, fourDays: 0, fiveDays: 0
            }
          },
          null, // M1 E1 - Not possible
          null  // M1 E2 - Not possible
        ],
        [null, null, null], // Two Required Middle Days - Not possible
        [null, null, null]  // Three Required Middle Days - Not possible
      ],
      
      3: [
        // Zero Required Middle Days
        [
          // M0 E0 - Full Employee Choice
          {
            middle: {
              zeroDays: 1, oneDay: 1, twoDays: 1,
              threeDays: 1 * compliance / 100, fourDays: 1 * compliance / 100, fiveDays: 1 * compliance / 100
            },
            edge: {
              zeroDays: 1, oneDay: .5, twoDays: 0, threeDays: 0, fourDays: 0, fiveDays: 0
            }
          },
          // M0 E1
          {
            middle: {
              zeroDays: 1, oneDay: 1, twoDays: .6667,
              threeDays: .6667 * compliance / 100, fourDays: .6667 * compliance / 100, fiveDays: .6667 * compliance / 100
            },
            edge: {
              zeroDays: 1, oneDay: 0, twoDays: 0, threeDays: 0, fourDays: 0, fiveDays: 0
            }
          },
          // M0 E2
          {
            middle: {
              zeroDays: 1, oneDay: .6667, twoDays: .3333,
              threeDays: .3333 * compliance / 100, fourDays: .3333 * compliance / 100, fiveDays: .3333 * compliance / 100
            },
            edge: {
              zeroDays: 1, oneDay: 1, twoDays: 1,
              threeDays: 1 * compliance / 100, fourDays: 1 * compliance / 100, fiveDays: 1 * compliance / 100
            }
          }
        ],
        // One Required Middle Day
        [
          // M1 E0
          {
            middle: {
              zeroDays: 1, oneDay: 1, twoDays: 1,
              threeDays: 1 * compliance / 100, fourDays: 1 * compliance / 100, fiveDays: 1 * compliance / 100
            },
            edge: {
              zeroDays: 1, oneDay: .5, twoDays: 0, threeDays: 0, fourDays: 0, fiveDays: 0
            }
          },
          // M1 E1
          {
            middle: {
              zeroDays: 1, oneDay: 1, twoDays: .5,
              threeDays: .5 * compliance / 100, fourDays: .5 * compliance / 100, fiveDays: .5 * compliance / 100
            },
            edge: {
              zeroDays: 1, oneDay: 0, twoDays: 0, threeDays: 0, fourDays: 0, fiveDays: 0
            }
          },
          null // M1 E2 - Not possible
        ],
        // Two Required Middle Days
        [
          // M2 E0
          {
            middle: {
              zeroDays: 1, oneDay: 1, twoDays: 1,
              threeDays: 1 * compliance / 100, fourDays: 1 * compliance / 100, fiveDays: 1 * compliance / 100
            },
            edge: {
              zeroDays: 1, oneDay: .5, twoDays: 0, threeDays: 0, fourDays: 0, fiveDays: 0
            }
          },
          null, // M2 E1 - Not possible
          null  // M2 E2 - Not possible
        ],
        [null, null, null] // Three Required Middle Days - Not possible
      ],
      
      4: [
        // Zero Required Middle Days
        [
          // M0 E0 - Full Employee Choice
          {
            middle: {
              zeroDays: 1, oneDay: 1,
              twoDays: 1 * compliance / 100, threeDays: 1 * compliance / 100, 
              fourDays: 1 * compliance / 100, fiveDays: 1 * compliance / 100
            },
            edge: {
              zeroDays: 1, oneDay: .5, twoDays: 0, threeDays: 0, fourDays: 0, fiveDays: 0
            }
          },
          // M0 E1
          {
            middle: {
              zeroDays: 1, oneDay: 1,
              twoDays: 1 * compliance / 100, threeDays: 1 * compliance / 100,
              fourDays: 1 * compliance / 100, fiveDays: 1 * compliance / 100
            },
            edge: {
              zeroDays: 1, oneDay: 0, twoDays: 0, threeDays: 0, fourDays: 0, fiveDays: 0
            }
          },
          // M0 E2
          {
            middle: {
              zeroDays: 1, oneDay: .6667,
              twoDays: .3333 * compliance / 100, threeDays: .3333 * compliance / 100,
              fourDays: .3333 * compliance / 100, fiveDays: .3333 * compliance / 100
            },
            edge: {
              zeroDays: 1, oneDay: 1,
              twoDays: 1 * compliance / 100, threeDays: 1 * compliance / 100,
              fourDays: 1 * compliance / 100, fiveDays: 1 * compliance / 100
            }
          }
        ],
        // One Required Middle Day
        [
          // M1 E0
          {
            middle: {
              zeroDays: 1, oneDay: 1,
              twoDays: 1 * compliance / 100, threeDays: 1 * compliance / 100,
              fourDays: 1 * compliance / 100, fiveDays: 1 * compliance / 100
            },
            edge: {
              zeroDays: 1, oneDay: .5,
              twoDays: .5 * compliance / 100, threeDays: .5 * compliance / 100,
              fourDays: .5 * compliance / 100, fiveDays: .5 * compliance / 100
            }
          },
          // M1 E1
          {
            middle: {
              zeroDays: 1, oneDay: 1,
              twoDays: 1 * compliance / 100, threeDays: 1 * compliance / 100,
              fourDays: 1 * compliance / 100, fiveDays: 1 * compliance / 100
            },
            edge: {
              zeroDays: 1, oneDay: 0, twoDays: 0, threeDays: 0, fourDays: 0, fiveDays: 0
            }
          },
          // M1 E2
          {
            middle: {
              zeroDays: 1, oneDay: .5,
              twoDays: .5 * compliance / 100, threeDays: .5 * compliance / 100,
              fourDays: .5 * compliance / 100, fiveDays: .5 * compliance / 100
            },
            edge: {
              zeroDays: 1, oneDay: 1,
              twoDays: 1 * compliance / 100, threeDays: 1 * compliance / 100,
              fourDays: 1 * compliance / 100, fiveDays: 1 * compliance / 100
            }
          }
        ],
        // Two Required Middle Days
        [
          // M2 E0
          {
            middle: {
              zeroDays: 1, oneDay: 1,
              twoDays: 1 * compliance / 100, threeDays: 1 * compliance / 100,
              fourDays: 1 * compliance / 100, fiveDays: 1 * compliance / 100
            },
            edge: {
              zeroDays: 1, oneDay: .5,
              twoDays: .5 * compliance / 100, threeDays: .5 * compliance / 100,
              fourDays: .5 * compliance / 100, fiveDays: .5 * compliance / 100
            }
          },
          // M2 E1
          {
            middle: {
              zeroDays: 1, oneDay: 1,
              twoDays: 1 * compliance / 100, threeDays: 1 * compliance / 100,
              fourDays: 1 * compliance / 100, fiveDays: 1 * compliance / 100
            },
            edge: {
              zeroDays: 1, oneDay: 0, twoDays: 0, threeDays: 0, fourDays: 0, fiveDays: 0
            }
          },
          null // M2 E2 - Not possible
        ],
        // Three Required Middle Days
        [
          // M3 E0
          {
            middle: {
              zeroDays: 1, oneDay: 1,
              twoDays: 1 * compliance / 100, threeDays: 1 * compliance / 100,
              fourDays: 1 * compliance / 100, fiveDays: 1 * compliance / 100
            },
            edge: {
              zeroDays: 1, oneDay: .5,
              twoDays: .5 * compliance / 100, threeDays: .5 * compliance / 100,
              fourDays: .5 * compliance / 100, fiveDays: .5 * compliance / 100
            }
          },
          null, // M3 E1 - Not possible
          null  // M3 E2 - Not possible
        ]
      ]
    };
    
    return tables[minDays] || tables[2]; // Default to minDays = 2 if not found
  };

  const probabilityTable = generateProbabilityTable(minDays, compliance);

  // Helper function to calculate compliance probability for required days
  const getComplianceProbability = (minDays, complianceRate) => ({
    zeroDays: 5 < minDays ? complianceRate / 100 : 1,
    oneDay: 4 < minDays ? complianceRate / 100 : 1,
    twoDays: 3 < minDays ? complianceRate / 100 : 1,
    threeDays: 2 < minDays ? complianceRate / 100 : 1,
    fourDays: 1 < minDays ? complianceRate / 100 : 1,
    fiveDays: 0 < minDays ? complianceRate / 100 : 1
  });

  // Helper function to calculate expected show-up for a day
  const calculateExpectedShowUp = (dayProbability) => {
    return dayProbability['zeroDays'] * wfhPreference['zeroDays'] + 
           dayProbability['oneDay'] * wfhPreference['oneDay'] + 
           dayProbability['twoDays'] * wfhPreference['twoDays'] +
           dayProbability['threeDays'] * wfhPreference['threeDays'] +
           dayProbability['fourDays'] * wfhPreference['fourDays'] +
           dayProbability['fiveDays'] * wfhPreference['fiveDays'];
  };

  // Helper function to count required days for a shift
  const countRequiredDays = (shift) => {
    let requiredMiddleDays = 0;
    let requiredEdgeDays = 0;

    if (shift['mon'] === true) requiredEdgeDays += 1;
    if (shift['tues'] === true) requiredMiddleDays += 1;
    if (shift['wed'] === true) requiredMiddleDays += 1;
    if (shift['thur'] === true) requiredMiddleDays += 1;
    if (shift['fri'] === true) requiredEdgeDays += 1;

    return { requiredMiddleDays, requiredEdgeDays, totalRequiredDays: requiredMiddleDays + requiredEdgeDays };
  };

  // Helper function to get day probabilities for a shift
  const getDayProbabilities = (shift, requiredCounts, middleProbability, edgeProbability, minDays, complianceRate) => {
    const complianceProb = getComplianceProbability(minDays, complianceRate);

    return {
      mon: shift['mon'] === true ? complianceProb : edgeProbability,
      tues: shift['tues'] === true ? complianceProb : middleProbability,
      wed: shift['wed'] === true ? complianceProb : middleProbability,
      thur: shift['thur'] === true ? complianceProb : middleProbability,
      fri: shift['fri'] === true ? complianceProb : edgeProbability
    };
  };

  let expShowUpMon = 0, expShowUpTues = 0, expShowUpWed = 0, expShowUpThur = 0, expShowUpFri = 0;

  if (hasShift === false || shifts.length === 1) {
    // Single shift or no shift scenario
    const requiredCounts = countRequiredDays(shifts[0]);
    const { requiredMiddleDays, requiredEdgeDays } = requiredCounts;

    // Check if the combination is valid (not null in the probability table)
    if (!probabilityTable[requiredMiddleDays] || !probabilityTable[requiredMiddleDays][requiredEdgeDays]) {
      throw new Error(`Invalid combination: ${requiredMiddleDays} middle days and ${requiredEdgeDays} edge days for minDays=${minDays}`);
    }

    const middleProbability = probabilityTable[requiredMiddleDays][requiredEdgeDays]['middle'];
    const edgeProbability = probabilityTable[requiredMiddleDays][requiredEdgeDays]['edge'];

    const dayProbs = getDayProbabilities(shifts[0], requiredCounts, middleProbability, edgeProbability, minDays, compliance);

    expShowUpMon = calculateExpectedShowUp(dayProbs.mon);
    expShowUpTues = calculateExpectedShowUp(dayProbs.tues);
    expShowUpWed = calculateExpectedShowUp(dayProbs.wed);
    expShowUpThur = calculateExpectedShowUp(dayProbs.thur);
    expShowUpFri = calculateExpectedShowUp(dayProbs.fri);

  } else {
    // Multiple shifts scenario
    for (let i = 0; i < shifts.length; i++) {
      const requiredCounts = countRequiredDays(shifts[i]);
      const { requiredMiddleDays, requiredEdgeDays } = requiredCounts;

      // Check if the combination is valid (not null in the probability table)
      if (!probabilityTable[requiredMiddleDays] || !probabilityTable[requiredMiddleDays][requiredEdgeDays]) {
        continue; // Skip invalid combinations
      }

      const middleProbability = probabilityTable[requiredMiddleDays][requiredEdgeDays]['middle'];
      const edgeProbability = probabilityTable[requiredMiddleDays][requiredEdgeDays]['edge'];

      const dayProbs = getDayProbabilities(shifts[i], requiredCounts, middleProbability, edgeProbability, minDays, compliance);

      // Get portion for this shift (default to 0 if not provided)
      const portion = shifts[i]['portion'] ? (shifts[i]['portion'] / 100) : 0;

      // Add weighted contribution from this shift
      expShowUpMon += portion * calculateExpectedShowUp(dayProbs.mon);
      expShowUpTues += portion * calculateExpectedShowUp(dayProbs.tues);
      expShowUpWed += portion * calculateExpectedShowUp(dayProbs.wed);
      expShowUpThur += portion * calculateExpectedShowUp(dayProbs.thur);
      expShowUpFri += portion * calculateExpectedShowUp(dayProbs.fri);
    }
  }

  // Find the maximum show-up day
  const max = Math.max(expShowUpMon, expShowUpTues, expShowUpWed, expShowUpThur, expShowUpFri);

  // Calculate sharing ratio
  const sharingRatio = (1 / (max / 100)).toFixed(2);

  // Return the output data
  return {
    max: Math.round(max),
    sharingRatio,
    mon: Math.round(expShowUpMon),
    tues: Math.round(expShowUpTues),
    wed: Math.round(expShowUpWed),
    thur: Math.round(expShowUpThur),
    fri: Math.round(expShowUpFri)
  };
};

const calculateOccupancyData_employeeSegmentationMinDays = (wfhPreference, compliance, minDays) => {
  // Probability table ordered by required in-office days (1-4)
  const probabilityTable = [
    // 1 Day In Required
    {
      middle: {
        zeroDays: 1, oneDay: 1, twoDays: 1, threeDays: .6667, fourDays: .3333, fiveDays: .3333 * compliance / 100
      },
      edge: {
        zeroDays: 1, oneDay: .5, twoDays: 0, threeDays: 0, fourDays: 0, fiveDays: 0
      }
    },
    // 2 Days In Required
    {
      middle: {
        zeroDays: 1, oneDay: 1, twoDays: 1, threeDays: .6667, fourDays: .6667 * compliance / 100, fiveDays: .6667 * compliance / 100
      },
      edge: {
        zeroDays: 1, oneDay: .5, twoDays: 0, threeDays: 0, fourDays: 0, fiveDays: 0
      }
    },
    // 3 Days In Required
    {
      middle: {
        zeroDays: 1, oneDay: 1, twoDays: 1, threeDays: 1 * compliance / 100, fourDays: 1 * compliance / 100, fiveDays: 1 * compliance / 100
      },
      edge: {
        zeroDays: 1, oneDay: .5, twoDays: 0, threeDays: 0, fourDays: 0, fiveDays: 0
      }
    },
    // 4 Days In Required
    {
      middle: {
        zeroDays: 1, oneDay: 1, twoDays: 1 * compliance / 100, threeDays: 1 * compliance / 100, fourDays: 1 * compliance / 100, fiveDays: 1 * compliance / 100
      },
      edge: {
        zeroDays: 1, oneDay: .5, twoDays: .5 * compliance / 100, threeDays: .5 * compliance / 100, fourDays: .5 * compliance / 100, fiveDays: .5 * compliance / 100
      }
    }
  ];

  // Helper function to calculate expected show-up
  const calculateExpectedShowUp = (probabilities) => {
    return probabilities['zeroDays'] * wfhPreference['zeroDays'] +
           probabilities['oneDay'] * wfhPreference['oneDay'] +
           probabilities['twoDays'] * wfhPreference['twoDays'] +
           probabilities['threeDays'] * wfhPreference['threeDays'] +
           probabilities['fourDays'] * wfhPreference['fourDays'] +
           probabilities['fiveDays'] * wfhPreference['fiveDays'];
  };

  // Get the probability set for the specified minimum days (subtract 1 for array index)
  const selectedProbabilities = probabilityTable[minDays - 1];

  // Calculate expected show-up for middle and edge days
  const expShowUpMiddle = calculateExpectedShowUp(selectedProbabilities.middle);
  const expShowUpEdge = calculateExpectedShowUp(selectedProbabilities.edge);

  // Assign to specific days (Mon/Fri are edge days, Tue/Wed/Thu are middle days)
  const expShowUpMon = expShowUpEdge;
  const expShowUpTues = expShowUpMiddle;
  const expShowUpWed = expShowUpMiddle;
  const expShowUpThur = expShowUpMiddle;
  const expShowUpFri = expShowUpEdge;

  // Calculate sharing ratio based on middle days (highest occupancy)
  const sharingRatio = (1 / (expShowUpMiddle / 100)).toFixed(2);

  // Return the output data
  return {
    max: Math.round(expShowUpMiddle),
    sharingRatio,
    mon: Math.round(expShowUpMon),
    tues: Math.round(expShowUpTues),
    wed: Math.round(expShowUpWed),
    thur: Math.round(expShowUpThur),
    fri: Math.round(expShowUpFri)
  };
};

const calculateOccupancyData_employeeSegmentationFullEmployeeChoice = (wfhPreference) => {
  // Fixed probability table for full employee choice scenario
  const probabilityTable = {
    middle: {
      zeroDays: 1, oneDay: 1, twoDays: 1, threeDays: .6667, fourDays: .3333, fiveDays: 0
    },
    edge: {
      zeroDays: 1, oneDay: .5, twoDays: 0, threeDays: 0, fourDays: 0, fiveDays: 0
    }
  };

  // Helper function to calculate expected show-up
  const calculateExpectedShowUp = (probabilities) => {
    return probabilities['zeroDays'] * wfhPreference['zeroDays'] +
           probabilities['oneDay'] * wfhPreference['oneDay'] +
           probabilities['twoDays'] * wfhPreference['twoDays'] +
           probabilities['threeDays'] * wfhPreference['threeDays'] +
           probabilities['fourDays'] * wfhPreference['fourDays'] +
           probabilities['fiveDays'] * wfhPreference['fiveDays'];
  };

  // Calculate expected show-up for each day type
  const expShowUpEdge = calculateExpectedShowUp(probabilityTable.edge);
  const expShowUpMiddle = calculateExpectedShowUp(probabilityTable.middle);

  // Assign to specific days (Mon/Fri are edge days, Tue/Wed/Thu are middle days)
  const expShowUpMon = expShowUpEdge;
  const expShowUpTues = expShowUpMiddle;
  const expShowUpWed = expShowUpMiddle;
  const expShowUpThur = expShowUpMiddle;
  const expShowUpFri = expShowUpEdge;

  // Find the maximum show-up day
  const max = Math.max(expShowUpMon, expShowUpTues, expShowUpWed, expShowUpThur, expShowUpFri);

  // Calculate sharing ratio
  const sharingRatio = (1 / (max / 100)).toFixed(2);

  // Return the output data (matching the original structure with both max and planningShowUpRate)
  return {
    max,
    planningShowUpRate: Math.round(max),
    sharingRatio,
    mon: Math.round(expShowUpMon),
    tues: Math.round(expShowUpTues),
    wed: Math.round(expShowUpWed),
    thur: Math.round(expShowUpThur),
    fri: Math.round(expShowUpFri)
  };
};

const calculateOccupancyData_employeeSegmentation = (params) => {
  const { 
    wfhPreference, 
    policyType, 
    shifts = null, 
    hasShift = false, 
    compliance = null, 
    minDays = null 
  } = params;

  // Validate required parameters based on policy type
  if (!wfhPreference || !policyType) {
    throw new Error('wfhPreference and policyType are required parameters');
  }

  // Route to appropriate calculation function based on policy type
  switch (policyType) {
    case 'fullChoice':
      return calculateOccupancyData_employeeSegmentationFullEmployeeChoice(wfhPreference);
    
    case 'minDays':
      if (compliance === null || minDays === null) {
        throw new Error('compliance and minDays are required for minDays policy type');
      }
      return calculateOccupancyData_employeeSegmentationMinDays(wfhPreference, compliance, minDays);
    
    case 'specificDays':
      if (shifts === null || compliance === null) {
        throw new Error('shifts and compliance are required for specificDays policy type');
      }
      return calculateOccupancyData(wfhPreference, shifts, hasShift, compliance);
    
    case 'specificDaysMinDays':
      if (shifts === null || compliance === null || minDays === null) {
        throw new Error('shifts, compliance, and minDays are required for specificDaysMinDays policy type');
      }
      return calculateOccupancyData_employeeSegmentationSpecificDaysMinDays(
        wfhPreference, shifts, hasShift, compliance, minDays
      );
    
    default:
      throw new Error(`Unknown policy type: ${policyType}. Valid types are: fullChoice, minDays, specificDays, specificDaysMinDays`);
  }
};

const calculateOccupancyData_dotwPeaks = (dotwPeaks) => {
    let numDays = 0;
    let showUpSum = 0;

    for (let day in dotwPeaks) {
        if (dotwPeaks[day]['include'] === true) {
            numDays += 1;
            showUpSum += dotwPeaks[day]['value']
        }
    }

    return Math.round(showUpSum / numDays)
}

const calculateOccupancyData_betaDistribution = (avgShowUp, sdShowUp, riskThreshold) => {
  // Input Validation
  if (avgShowUp <= 0 || avgShowUp >= 100) {
    throw new Error('Average show-up rate must be between 0 and 100.');
  }
  if (sdShowUp <= 0 || sdShowUp >= 100) {
    throw new Error('Standard deviation must be between 0 and 100.');
  }
  if (riskThreshold <= 0 || riskThreshold >= 100) {
    throw new Error('Risk threshold must be between 0 and 100.');
  }

  // Convert percentages to decimals
  const avgShowUpDecimal = avgShowUp / 100;
  const sdShowUpDecimal = sdShowUp / 100;
  const riskThresholdDecimal = riskThreshold / 100;

  const variance = Math.pow(sdShowUpDecimal, 2);
  const temp = (avgShowUpDecimal * (1 - avgShowUpDecimal) / variance) - 1;

  const alpha = avgShowUpDecimal * temp;
  const beta = (1 - avgShowUpDecimal) * temp;

  // Check if alpha and beta are positive
  if (alpha <= 0 || beta <= 0) {
    throw new Error('Invalid alpha or beta parameters calculated.');
  }

  // Note: This assumes jStat is available in the environment
  // You may need to import or require jStat library
  const planningShowUp = jStat.beta.inv(riskThresholdDecimal, alpha, beta);

  // Check if planningShowUp is a valid number
  if (isNaN(planningShowUp) || planningShowUp <= 0 || planningShowUp >= 1) {
    throw new Error('Invalid planning show-up rate calculated.');
  }

  const sharingRatio = 1 / planningShowUp;

  // Convert planningShowUp back to percentage for output
  const planningShowUpPercentage = planningShowUp * 100;

  return { 
    planningShowUp: Math.round(planningShowUpPercentage), 
    sharingRatio: sharingRatio.toFixed(2), 
    alpha, 
    beta 
  };
};

module.exports = {
    calculateOccupancyData_employeeSegmentationSpecificDaysOnly,
    calculateOccupancyData_employeeSegmentationSpecificDaysMinDays,
    calculateOccupancyData_employeeSegmentationMinDays,
    calculateOccupancyData_employeeSegmentationFullEmployeeChoice,
    calculateOccupancyData_employeeSegmentation,
    calculateOccupancyData_dotwPeaks,
    calculateOccupancyData_betaDistribution
};