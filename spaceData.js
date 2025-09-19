const spaceData = [
      {
        name: "Workbench",
        category: "Individual",
        openEnclosed: "Open",
        description: "A specialized workstation with additional counter space, shelving, and tool storage for hands-on technical work and equipment assembly.",
        size: {
          size: 12.5,
          fixed: true,
          unitOfMeasurement: "Square Feet",
          dimensionL: 2.5,
          dimensionW: 5
        },
        seats: 1
      },
      {
        name: "Team / Project Room",
        category: "Collaboration",
        openEnclosed: "Enclosed",
        description: "A dedicated meeting space where project materials, charts, and work can remain set up between sessions for ongoing collaborative work.",
        size: {
          size: 288,
          fixed: true,
          unitOfMeasurement: "Square Feet",
          dimensionL: 12,
          dimensionW: 24
        },
        seats: 8,
        primaryAllocation: {
          x: 1,
          y: 50,
          allocationUnit: "headcount"
        }
      },
      {
        name: "Demo Area",
        category: "Specialty",
        openEnclosed: "Enclosed",
        description: "A presentation space designed for showcasing products, conducting demonstrations, or delivering formal presentations to clients and stakeholders.",
        size: {
          size: 360,
          fixed: true,
          unitOfMeasurement: "Square Feet",
          dimensionL: 18,
          dimensionW: 20
        },
        seats: 20,
        primaryAllocation: {
          x: 1,
          y: 1,
          allocationUnit: "building"
        }
      },
      {
        name: "Gaming / Rec Area (Small)",
        category: "Amenity",
        openEnclosed: "Enclosed",
        description: "A casual recreational space with games, comfortable seating, and entertainment options for employee relaxation and informal socializing.",
        size: {
          size: 288,
          fixed: true,
          unitOfMeasurement: "Square Feet",
          dimensionL: 12,
          dimensionW: 24
        },
        seats: 12,
        primaryAllocation: {
          x: 1,
          y: 1,
          allocationUnit: "building"
        }
      },
      {
        name: "Security Control Room",
        category: "Support",
        openEnclosed: "Enclosed",
        description: "A centralized monitoring station equipped with surveillance systems, security equipment, and communication tools for facility oversight.",
        size: {
          size: 288,
          fixed: true,
          unitOfMeasurement: "Square Feet",
          dimensionL: 12,
          dimensionW: 24
        },
        seats: 3,
        primaryAllocation: {
          x: 1,
          y: 1,
          allocationUnit: "building"
        }
      },
      {
        name: "Lab Space",
        category: "Specialty",
        openEnclosed: "Enclosed",
        description: "A specialized work environment with controlled conditions, equipment, and safety features for research, testing, or scientific work.",
        size: {
          size: 288,
          fixed: true,
          unitOfMeasurement: "Square Feet",
          dimensionL: 12,
          dimensionW: 24
        },
        seats: 6,
        primaryAllocation: {
          x: 1,
          y: 15,
          allocationUnit: "specific departments"
        },
        alternativeAllocation: {
          x: 1,
          y: 1,
          allocationUnit: "building"
        }
      },
      {
        name: "Client Conference Rooms",
        category: "Amenity",
        subcategory: "Specialty Collaboration",
        openEnclosed: "Enclosed",
        description: "Professionally appointed meeting rooms with premium finishes and presentation technology specifically designed for external client interactions.",
        size: {
          size: 288,
          fixed: true,
          unitOfMeasurement: "Square Feet",
          dimensionL: 12,
          dimensionW: 24
        },
        seats: 10,
        primaryAllocation: {
          x: 1,
          y: 25,
          allocationUnit: "headcount"
        }
      },
      {
        name: "Legal Library (Standard)",
        category: "Specialty",
        openEnclosed: "Enclosed",
        description: "A quiet study space with shelving for legal references, case law, and regulatory materials along with research seating.",
        size: {
          size: 432,
          fixed: true,
          unitOfMeasurement: "Square Feet",
          dimensionL: 24,
          dimensionW: 18
        },
        seats: 15,
        primaryAllocation: {
          x: 1,
          y: 10,
          allocationUnit: "specific departments",
        },
        alternativeAllocation: {
          x: 1,
          y: 30,
          allocationUnit: "headcount",
          round: "Down"
        }
      },
      {
        name: "Legal Library (Large)",
        category: "Specialty",
        openEnclosed: "Enclosed",
        description: "An extensive research space with comprehensive legal collections, multiple study areas, and specialized reference storage systems.",
        size: {
          size: 576,
          fixed: true,
          unitOfMeasurement: "Square Feet",
          dimensionL: 24,
          dimensionW: 24
        },
        seats: 25,
        primaryAllocation: {
          x: 1,
          y: 10,
          allocationUnit: "specific departments",
        },
        alternativeAllocation: {
          x: 1,
          y: 50,
          allocationUnit: "headcount",
          round: "Down"
        }
      },
      {
        name: "Sequestered Space",
        category: "Specialty",
        openEnclosed: "Enclosed",
        description: "A physically separated work area with controlled access designed to meet compliance requirements and maintain confidential operations.",
        size: {
          size: 500,
          fixed: true,
          unitOfMeasurement: "Square Feet"
        },
        seats: 4,
        primaryAllocation: {
          x: 1,
          y: 1,
          allocationUnit: "building"
        }
      },
      {
        name: "Secure Meeting Rooms",
        category: "Amenity",
        subcategory: "Specialty Collaboration",
        openEnclosed: "Enclosed",
        description: "Private conference spaces with enhanced soundproofing and access controls for confidential discussions and sensitive information sharing.",
        size: {
          size: 288,
          fixed: true,
          unitOfMeasurement: "Square Feet",
          dimensionL: 12,
          dimensionW: 24
        },
        seats: 7,
        primaryAllocation: {
          x: 1,
          y: 30,
          allocationUnit: "specific departments"
        },
        alternativeAllocation: {
          x: 1,
          y: 50,
          allocationUnit: "headcount"
        }
      },
      {
        name: "Vault / Secure Storage",
        category: "Support",
        openEnclosed: "Enclosed",
        description: "A high-security storage room with reinforced construction, access controls, and specialized storage systems for valuable items or documents.",
        size: {
          size: 120,
          fixed: true,
          unitOfMeasurement: "Square Feet",
          dimensionL: 10,
          dimensionW: 12
        },
        primaryAllocation: {
          x: 1,
          y: 1,
          allocationUnit: "building"
        }
      },
      {
        name: "Trading Floor",
        category: "Specialty",
        openEnclosed: "Open",
        description: "An open workspace with specialized technology infrastructure, multiple monitors, and real-time data systems for financial trading operations.",
        size: {
          size: 1000,
          fixed: true,
          unitOfMeasurement: "Square Feet"
        },
        seats: 50,
        primaryAllocation: {
          x: 1,
          y: 1,
          allocationUnit: "building"
        }
      },
      {
        name: "Recording Studio",
        category: "Specialty",
        openEnclosed: "Enclosed",
        description: "A soundproofed room with acoustic treatment and audio/video equipment for content creation, podcasting, or media production.",
        size: {
          size: 288,
          fixed: true,
          unitOfMeasurement: "Square Feet",
          dimensionL: 12,
          dimensionW: 24
        },
        primaryAllocation: {
          x: 1,
          y: 1,
          allocationUnit: "building"
        }
      },
      {
        name: "Design Archive",
        category: "Support",
        openEnclosed: "Enclosed",
        description: "A storage and reference space with specialized shelving, organization systems, and display areas for physical design samples and materials.",
        size: {
          size: 288,
          fixed: true,
          unitOfMeasurement: "Square Feet",
          dimensionL: 12,
          dimensionW: 24
        },
        primaryAllocation: {
          x: 1,
          y: 50,
          allocationUnit: "specific departments"
        },
        alternativeAllocation: {
          x: 1,
          y: 1,
          allocationUnit: "building"
        }
      },
      {
        name: "Engineering Library",
        category: "Specialty",
        openEnclosed: "Enclosed",
        description: "A technical reference center with shelving for manuals, standards, blueprints, and specialized engineering documentation with study areas.",
        size: {
          size: 288,
          fixed: true,
          unitOfMeasurement: "Square Feet",
          dimensionL: 12,
          dimensionW: 24
        },
        seats: 8,
        primaryAllocation: {
          x: 1,
          y: 50,
          allocationUnit: "specific departments"
        },
        alternativeAllocation: {
          x: 1,
          y: 1,
          allocationUnit: "building"
        }
      },
      {
        name: "Equipment Testing Area",
        category: "Specialty",
        openEnclosed: "Enclosed",
        description: "A workspace designed for product testing and validation with proper ventilation, safety equipment, and space for testing apparatus.",
        size: {
          size: 288,
          fixed: true,
          unitOfMeasurement: "Square Feet",
          dimensionL: 12,
          dimensionW: 24
        },
        primaryAllocation: {
          x: 1,
          y: 25,
          allocationUnit: "specific departments"
        },
        alternativeAllocation: {
          x: 1,
          y: 1,
          allocationUnit: "building"
        }
      },
      {
        name: "Security Operations Center (SOC)",
        category: "Support",
        openEnclosed: "Enclosed",
        description: "A 24/7 monitoring facility with multiple workstations, displays, and cybersecurity tools for threat detection and incident response.",
        size: {
          size: 432,
          fixed: true,
          unitOfMeasurement: "Square Feet",
          dimensionL: 24,
          dimensionW: 18
        },
        seats: 6,
        primaryAllocation: {
          x: 1,
          y: 1,
          allocationUnit: "building"
        }
      },
      {
        name: "Test Kitchen",
        category: "Specialty",
        openEnclosed: "Enclosed",
        description: "A commercial-grade kitchen facility with professional equipment, prep areas, and testing capabilities for food development and culinary work.",
        size: {
          size: 576,
          fixed: true,
          unitOfMeasurement: "Square Feet",
          dimensionL: 24,
          dimensionW: 24
        },
        seats: 6,
        primaryAllocation: {
          x: 1,
          y: 50,
          allocationUnit: "specific departments"
        },
        alternativeAllocation: {
          x: 1,
          y: 1,
          allocationUnit: "building"
        }
      },
      {
        name: "Presentation Rooms",
        category: "Amenity",
        subcategory: "Specialty Collaboration",
        openEnclosed: "Enclosed",
        description: "Formal meeting spaces with advanced audio-visual equipment, tiered seating, and presentation technology for training and large group sessions.",
        size: {
          size: 576,
          fixed: true,
          unitOfMeasurement: "Square Feet",
          dimensionL: 24,
          dimensionW: 24
        },
        seats: 25,
        primaryAllocation: {
          x: 1,
          y: 40,
          allocationUnit: "headcount"
        }
      },
      {
        name: "Small Lobby / Front Desk",
        category: "Amenity",
        openEnclosed: "Open",
        description: "A compact entrance area with reception seating, company branding, and a service counter for visitor greeting and basic administrative functions.",
        size: {
          size: 288,
          fixed: true,
          unitOfMeasurement: "Square Feet",
          dimensionL: 12,
          dimensionW: 24
        },
        primaryAllocation: {
          x: 1,
          y: 1,
          allocationUnit: "building"
        }
      },
      {
        name: "Wellness Room",
        category: "Amenity",
        openEnclosed: "Enclosed",
        description: "A private, quiet space with comfortable seating and amenities for nursing, meditation, prayer, or personal health needs.",
        size: {
          size: 120,
          fixed: true,
          unitOfMeasurement: "Square Feet",
          dimensionL: 10,
          dimensionW: 12
        },
        primaryAllocation: {
          x: 1,
          y: 1,
          allocationUnit: "building"
        },
        alternativeAllocation: {
          x: 1,
          y: 1,
          allocationUnit: "floors"
        }
      },
      {
        name: "Mail Center",
        category: "Amenity",
        openEnclosed: "Enclosed",
        description: "A dedicated area with sorting equipment, storage systems, and processing space for handling incoming and outgoing mail and packages.",
        size: {
          size: 288,
          fixed: true,
          unitOfMeasurement: "Square Feet",
          dimensionL: 12,
          dimensionW: 24
        },
        primaryAllocation: {
          x: 1,
          y: 1,
          allocationUnit: "building"
        }
      }
    ];