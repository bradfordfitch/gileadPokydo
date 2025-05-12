const xlsx = require('xlsx');
const openAiKey = process.env.OPENAI_API_KEY

const OpenAI = require('openai');

const openai = new OpenAI({
  apiKey: openAiKey, 
});

module.exports.processSpreadsheet = (file) => {
    const filePath = file.path;
    const fileType = file.mimetype;

    console.log("File Type: ", fileType);

    // 1. Validate File Type (XLSX Only)
    const allowedTypes = [
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' // XLSX Only
    ];

    if (!allowedTypes.includes(fileType)) {
        fs.unlinkSync(filePath); // Delete invalid file
        throw new Error("Invalid file type. Only Excel (XLSX) files are allowed.");
    }

    // 2. Process XLSX File
    const workbook = xlsx.readFile(filePath);
    const sheetNames = workbook.SheetNames;

    console.log(`Number of tabs: ${sheetNames.length}`);
    console.log(`Tab names: ${sheetNames.join(', ')}`);

    // 3. Prepare structured data for each sheet
    const sheetsData = sheetNames.map((sheetName, index) => {
        const sheetData = xlsx.utils.sheet_to_json(workbook.Sheets[sheetName], { header: 1 });

        return {
            index: index + 1,  // Tab order (1-based index)
            name: sheetName,    // Tab name
            content: sheetData  // Tab data as an array of rows
        };
    });

    return sheetsData;
};

module.exports.analyzeSpreadsheet = async (sheet) => {
    try {
        const messages = [{
            role: "system", 
            content: `
                You will be provided with a spreadsheet containing office space planning assumptions. The data is structured as an array of arrays, where each inner array represents a row of data. Your task is to analyze this data and classify it into predefined categories.

                ### Output Format
                Your response must be structured as JSON with the following keys:
                - "valid" (boolean): true if the data contains at least one recognized category (see below); false otherwise.
                - "message" (string, optional): Only populate this if "valid": false". Provide a brief explanation of why the data cannot be used.
                - "category" (enum: "spaceList", "seatingAssumptions", "designFactors", "collaborativeSeatingAssumptions", "components"): The string category that applies to the data. If no category matches, return an empty array.
                - "unitOfMeasurement" (enum: "Square Feet", "Square Meters")

                ---

                ### Primary Categories
                Determine the category of the provided data using the classifications below. The data may contain one or more of these categories:
                - "spaceList": The data appears to list office spaces, with varying levels of supporting information (e.g., size, quantity, unit type).
                    -> Example space row: ["Small Meeting Room", 144, 1, 32, "seats"]
                - "seatingAssumptions": The data contains assumptions about seating, such as percent assigned seats, sharing ratios (also known as "dsr" or "level of sharing"), or other seating allocation metrics.
                - "designFactors": The data relates to circulation factors (open circulation, enclosed circulation) or loss factors (also known as "core factor", "load factor", "common area factor", "add-on factor").
                - "collaborativeSeatingAssumptions": The data involves assumptions about allocating collaborative spaces, such as meeting rooms and open collaboration areas.
                - "components": The data lists furniture or technology components within spaces.
                    - Example component row: ["60 inch TV", 300]
                - Clarification: If the data contains mostly spaces with some components mixed in, assume the data is "spaceList", not "components".

                ---

                ### Additional Consideration: Unit of Measurement
                - If possible, determine whether the dataset includes a unit of measurement: "Square Feet" or "Square Meters".
                - Look for indicators such as: "NSF", "USF", "RSF", "NSqM", "USqM", "RSqM", "feet", "meters", "metres".
                - If no unit is found, do not infer one. Simply omit the unit field.

                ---

                ### Final JSON Output
                Return the structured JSON output as follows:
                {
                    "valid": true, 
                    "message": "",
                    "category": "spaceList"
                }

                --
                If no valid category is detected:
                {
                    "valid": false, 
                    "message": "The provided data does not contain recognizable office space planning assumptions.",
                    "category": "",
                    "unitOfMeasurement": ""
                }

                Analyze the following data:
                ${sheet.content}
            `
        }]
  
        const responseFormat = {
            type: "json_schema",
            json_schema: {
                name: "analyze_spreadsheet",
                strict: true,  // Enforces strict JSON mode
                schema: {
                    type: "object",
                    properties: {
                        valid: { type: "boolean" },
                        message: { type: "string" },
                        category: {
                            type: "string",
                            enum: [
                                "spaceList", 
                                "seatingAssumptions", 
                                "designFactors", 
                                "collaborativeSeatingAssumptions", 
                                "components",
                                ""
                            ]
                            
                        },
                        unitOfMeasurement: { 
                            type: "string",
                            enum: ["Square Feet", "Square Meters", ""]
                        }
                    },
                    required: ["valid", "message", "category", "unitOfMeasurement"],
                    additionalProperties: false
                }
            }
        };
        
  
        const completion = await openai.chat.completions.create({
            model: "gpt-4o-mini-2024-07-18",
            messages,
            response_format: responseFormat  // Strict JSON format enforcement
        });
  
        let assistantResponse = completion.choices[0].message.content;
  
        console.log("Assistant Response:", assistantResponse);

        return assistantResponse

    } catch (error) {
        console.error("Error calling OpenAI API:", error);
        res.status(500).json({ error: error.message });
    }
}

module.exports.verifyAssumptions = async (sheet, category) => {
    try {

        console.log("Verifying assumptions")

        const validCategories = [
            "spaceList", 
            "seatingAssumptions", 
            "designFactors", 
            "collaborativeSeatingAssumptions", 
            "components"
        ]

        if (validCategories.includes(category)) {
            switch (category) {
                case "spaceList": {
                  await createSpacesArray(sheet)
                  break;
                }
                
                default: 
                console.log(`Something went wrong.`)
            }
        } else {
            console.log("Category submitted to verify is not valid")
        }
    } catch {

    }
}

const verifySpaceList = async (sheet) => {
    console.log("Verifying space list...")
    const messages = [{
        role: "system", 
        content: `
            You will be provided with a spreadsheet containing a list of spaces. The data is structured as an array of arrays, where each inner array represents a row of data. Your task is to determine if the spreadsheet data below is sufficient for creating a space library for office space planning assumptions.

            ### Output Format
            Your response must be structured as JSON with the following keys:
            - "valid" (boolean): true if the data can be used to create a space library(see below); false otherwise.
            - "message" (string, optional): Only populate this if "valid": false". Provide a brief explanation of why the data cannot be used. If you think the data could be valid with clarification, ask questions that could help verify its validity.

            ### Criteria for the spreadsheet data to be able to make a space library:
            - Each space must have a name
            - Each space must have a category
            - Each space must have a size. The size most likely will be a fixed size; however, some spaces, like amenities, may be defined with a variable size.
            - Each space must have an allocation ratio *with the exception of individual seats.
                -> Allocation ratios are typically structured: X per Y <unit> (ex: 1 per 20 individual seats). Sometimes it's provided in one cell like the example; othertimes, it is broken out into 3 cells (X, Y, Unit). 
                -> *Individual seats don't need allocation ratios: workstations (may be called 'benches', 'cubicles', 'desks') and offices (may be called 'private offices', 'ofad', 'office for a day'). If some spaces are missing allocation ratios that don't seem like a individual seats, then return valid: false.

            --
            Hint:
            - Look for column headers to help decipher what columns represent. The column headers may not literally say 'name', 'category', etc. but try your best to decipher if what was provided meets the criteria above. 
            - The user may have provided much more than the minimum provided. That is ok. Don't invalidate the data due to there being extra data.

            Verify the following data:
            ${sheet.content}
        `
    }]

    const responseFormat = {
        type: "json_schema",
        json_schema: {
            name: "analyze_spreadsheet",
            strict: true,  // Enforces strict JSON mode
            schema: {
                type: "object",
                properties: {
                    valid: { type: "boolean" },
                    message: { type: "string" }
                },
                required: ["valid", "message"],
                additionalProperties: false
            }
        }
    };
    

    const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini-2024-07-18",
        messages,
        response_format: responseFormat  // Strict JSON format enforcement
    });

    let assistantResponse = completion.choices[0].message.content;

    console.log("Assistant Response:", assistantResponse);

    return assistantResponse
}


module.exports.validateSpaceLibrary = async (sheetData) => {
    try {
      const messages = [{
        role: "system",
        content: `
          You will be provided with an Excel spreadsheet containing a potential space library for office planning. 
          The data is structured as an array of arrays, where each inner array represents a row of data.
          
          Your task is to analyze this data and determine:
          1. If it is valid for use as a space library
          2. What column structure it follows
          3. If it's only partially valid, what quality of data it contains
          
          ### Output Format
          Your response must be a JSON object with the following properties:
          - "valid" (boolean): true if the data contains the minimum required fields; false otherwise
          - "message" (string): Explanation of validation result, especially important if not valid
          - "quality" (string, enum: "full", "partial"): Indicates if all spaces are fully valid or if some are only partially valid
          - "structure" (object): Mapping of column indices to space properties
          
          ### Required Space Properties
          Each space must have:
          - name (string): The name of the space
          - category (string): The category of the space (e.g., Meeting Room, Office, Workstation)
          - size (number): The size in square feet or square meters, OR information about variable sizing
          
          ### Allocation Detection - MULTIPLE COLUMNS
          VERY IMPORTANT: For allocation data, we need to identify ALL columns that might contain allocation-related information.
          
          Scan ALL columns for ANY of these patterns and mark any relevant columns in an ARRAY called "allocationColumns":
          - Patterns like "1 per 10 headcount", "2 per floor", "1:20 seats", "1:50", etc.
          - Percentage values like "5%", "10%", "7.5%"
          - Words like "per", "ratio", "allocation", "seats", "headcount"
          - Column headers with terms like "X", "Y", "Unit", "Allocation", "Ratio", "Composition", etc.
          
          For example, if allocation data is spread across columns 4, 5, and 6, your structure should include:
          "allocationColumns": [4, 5, 6]
          
          If all allocation data is in a single column (e.g., column 4), your structure should include:
          "allocationColumns": [4]
          
          The actual parsing will be done in a later step, so ALL potential allocation columns should be included.
          
          ### Structure Detection
          Determine which columns in the data correspond to which required properties.
          Look for headers that might indicate:
          - Space name (e.g., "Name", "Space", "Type", "Description")
          - Category (e.g., "Category", "Type", "Classification")
          - Size (e.g., "Size", "SF", "SqM", "Area", "NSF")
          - Fixed/Variable indicator (e.g., "Fixed Size", "Variable")
          - For variable size: Min size, Max size
          - For variable size: Dimension Length and Width
          - ANY allocation-related terms: "Ratio", "Allocation", "Per", "Per Person", "X per Y", "Composition", "%"
          - Open/Enclosed (e.g., "Type", "Open/Enclosed", "Configuration")
          - Seats (e.g., "Seats", "Capacity", "People")
          
          Analyze the following data and return your findings:
          ${JSON.stringify(sheetData)}
        `
      }];
  
      const responseFormat = {
        type: "json_schema",
        json_schema: {
          name: "space_library_validation",
          strict: true,
          schema: {
            type: "object",
            properties: {
              valid: { type: "boolean" },
              message: { type: "string" },
              quality: { type: "string", enum: ["full", "partial", ""] },
              structure: { 
                type: "object",
                properties: {
                  name: { type: ["integer", "null"] },
                  category: { type: ["integer", "null"] },
                  subcategory: { type: ["integer", "null"] },
                  size: { type: ["integer", "null"] },
                  fixed: { type: ["integer", "null"] },
                  min: { type: ["integer", "null"] },
                  max: { type: ["integer", "null"] },
                  dimensionL: { type: ["integer", "null"] },
                  dimensionW: { type: ["integer", "null"] },
                  allocationColumns: { 
                    type: ["array", "null"],
                    items: { type: "integer" }
                  },
                  combinedDimensions: { type: ["integer", "null"] },
                  sizeRange: { type: ["integer", "null"] },
                  openEnclosed: { type: ["integer", "null"] },
                  seats: { type: ["integer", "null"] },
                  round: { type: ["integer", "null"] }
                },
                required: ["name", "category", "subcategory", "size", "fixed", "min", "max", "dimensionL", "dimensionW", 
                          "allocationColumns", "combinedDimensions", "sizeRange", "openEnclosed", "seats", "round"],
                additionalProperties: false
              }
            },
            required: ["valid", "message", "quality", "structure"],
            additionalProperties: false
          }
        }
      };
  
      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini-2024-07-18",
        messages,
        response_format: responseFormat
      });
  
      return completion.choices[0].message.content;
    } catch (error) {
      console.error("Error validating space library:", error);
      throw error;
    }
};
  
module.exports.parseSpaceLibrary = async (sheetData, structure) => {
    try {
        const messages = [{
          role: "system",
          content: `
            You will be provided with an Excel spreadsheet and its structure mapping. Your task is to parse 
            this data into space objects for an office planning application.
            
            ### Input
            - sheetData: An array of arrays representing the Excel data
            - structure: An object mapping column indices to space properties
            
            ### Output Requirements
            Return a JSON object with:
            - validSpaces: An array of fully valid space objects with all required information
            - partialSpaces: An array of partially valid space objects with the same structure as validSpaces
            
            ### Space Object Structure
            Each space object should have:
            - name: String (required)
            - category: String (required)
            - subcategory: String (optional)
            - openEnclosed: String ("Open" or "Enclosed")
            - description: String (optional)
            - seats: Number (optional - number of seats in the space)
            - onByDefault: Boolean (true by default)
            
            ### Size Structure
            - size: Object (required)
              - size: Number (the area of the space, required if fixed is true)
              - min: Number (minimum size, optional, for variable sizing)
              - max: Number (maximum size, optional, for variable sizing)
              - fixed: Boolean (true for fixed size spaces, default; false for variable)
              - variableSize: Object (required if fixed is false)
                  - x: Number (required for variable size - how many units of space)
                  - y: Number (required for variable size - per how many allocation units)
                  - allocationUnit: String (must be one of: "individual seats", "headcount", "sharing population", "building", "floors", "specific departments")
                  - round: String (one of: "Up", "Down", "Nearest", defaults to "Nearest")
              - dimensionL: Number (optional - length dimension)
              - dimensionW: Number (optional - width dimension)
            
            ### CRITICALLY IMPORTANT: Allocation Type Detection
            For each space, you must determine the correct allocation type based on the data in the allocationColumns:
            
            1. INDIVIDUAL SPACES:
               - If the space name/category contains "workstation", "office", "desk", etc., set BOTH composition=null AND primaryAllocation=null
            
            2. PERCENTAGE-BASED ALLOCATION:
               - If the allocation value contains a % sign (e.g., "5%", "10.5%")
               - If the allocation value is a number between 0-200 without a ratio pattern
               - If the allocation value mentions "percentage" or "percent" or has phrases like "20% of seats"
               - THEN: Set composition to the numeric value (e.g., "5%" → 5) and primaryAllocation=null
               - THESE ARE VALID SPACES, not partial spaces
            
            3. RATIO-BASED ALLOCATION:
               - If the allocation follows patterns like "1 per 50 headcount", "1:20 seats", "1 per floor"
               - THEN: Set composition=null and create a primaryAllocation object with x, y, allocationUnit, etc.
            
            4. Only put spaces in partialSpaces if they are actually missing required info, NOT because they use percentage-based allocation!
            
            ### Examples of Allocation Values and How to Handle Them:
            - "5%" → composition=5, primaryAllocation=null
            - "3.5" → composition=3.5, primaryAllocation=null
            - "20% of meeting room seats" → composition=20, primaryAllocation=null 
            - "25% of open collab" → composition=25, primaryAllocation=null
            - "1 per 20 headcount" → composition=null, primaryAllocation=(x:1, y:20, unit:"headcount")
            - "1:50 seats" → composition=null, primaryAllocation=(x:1, y:50, unit:"individual seats")
            
            ### Unit Mapping
            Map these words to allocation units:
            - "people", "employees", "staff", "headcount" → "headcount"
            - "seats", "desks", "workstations" → "individual seats"
            - "sharers", "sharing population" → "sharing population"
            - "building", "facility" → "building"
            - "floor", "level" → "floors"
            
            ### Default Values
            - If allocation unit is missing but allocation is provided, default to "individual seats"
            - Default round method to "Nearest" if not specified
            - For individual spaces, default openEnclosed based on type ("Office" → "Enclosed", "Workstation" → "Open")
            - Default specificDepartments to an empty array when not specified
            - Default onByDefault to true for all spaces
            
            Parse the following data using the provided structure:
            SheetData: ${JSON.stringify(sheetData)}
            Structure: ${JSON.stringify(structure)}
          `
        }];

        const responseFormat = {
          type: "json_schema",
          json_schema: {
            name: "space_library_parser",
            strict: true,
            schema: {
              type: "object",
              properties: {
                validSpaces: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      name: { type: "string" },
                      category: { type: "string" },
                      subcategory: { type: ["string", "null"] },
                      description: { type: ["string", "null"] },
                      size: {
                        type: "object",
                        properties: {
                          size: { type: ["number", "null"] },
                          min: { type: ["number", "null"] },
                          max: { type: ["number", "null"] },
                          fixed: { type: "boolean" },
                          variableSize: {
                            type: ["object", "null"],
                            properties: {
                              x: { type: "number" },
                              y: { type: "number" },
                              allocationUnit: { 
                                type: "string",
                                enum: ["individual seats", "headcount", "sharing population", "building", "floors", "specific departments"]
                              },
                              round: { 
                                type: "string",
                                enum: ["Up", "Down", "Nearest"]
                              }
                            },
                            required: ["x", "y", "allocationUnit", "round"],
                            additionalProperties: false
                          },
                          dimensionL: { type: ["number", "null"] },
                          dimensionW: { type: ["number", "null"] }
                        },
                        required: ["size", "min", "max", "fixed", "variableSize", "dimensionL", "dimensionW"],
                        additionalProperties: false
                      },
                      openEnclosed: { type: "string", enum: ["Open", "Enclosed"] },
                      seats: { type: ["number", "null"] },
                      onByDefault: { type: "boolean" },
                      composition: { type: ["number", "null"] },
                      primaryAllocation: {
                        type: ["object", "null"],
                        properties: {
                          x: { type: "number" },
                          y: { type: "number" },
                          allocationUnit: { 
                            type: "string",
                            enum: ["individual seats", "headcount", "sharing population", "building", "floors", "specific departments"]
                          },
                          round: { 
                            type: "string",
                            enum: ["Up", "Down", "Nearest"]
                          },
                          specificDepartments: {
                            type: "array",
                            items: { type: "string" }
                          }
                        },
                        required: ["x", "y", "allocationUnit", "round", "specificDepartments"],
                        additionalProperties: false
                      }
                    },
                    required: ["name", "category", "subcategory", "description", "size", "openEnclosed", "seats", "onByDefault", "composition", "primaryAllocation"],
                    additionalProperties: false
                  }
                },
                partialSpaces: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      name: { type: "string" },
                      category: { type: "string" },
                      subcategory: { type: ["string", "null"] },
                      description: { type: ["string", "null"] },
                      size: {
                        type: "object",
                        properties: {
                          size: { type: ["number", "null"] },
                          min: { type: ["number", "null"] },
                          max: { type: ["number", "null"] },
                          fixed: { type: "boolean" },
                          variableSize: {
                            type: ["object", "null"],
                            properties: {
                              x: { type: "number" },
                              y: { type: "number" },
                              allocationUnit: { 
                                type: "string",
                                enum: ["individual seats", "headcount", "sharing population", "building", "floors", "specific departments"]
                              },
                              round: { 
                                type: "string",
                                enum: ["Up", "Down", "Nearest"]
                              }
                            },
                            required: ["x", "y", "allocationUnit", "round"],
                            additionalProperties: false
                          },
                          dimensionL: { type: ["number", "null"] },
                          dimensionW: { type: ["number", "null"] }
                        },
                        required: ["size", "min", "max", "fixed", "variableSize", "dimensionL", "dimensionW"],
                        additionalProperties: false
                      },
                      openEnclosed: { type: "string", enum: ["Open", "Enclosed"] },
                      seats: { type: ["number", "null"] },
                      onByDefault: { type: "boolean" },
                      composition: { type: ["number", "null"] },
                      primaryAllocation: {
                        type: ["object", "null"],
                        properties: {
                          x: { type: "number" },
                          y: { type: "number" },
                          allocationUnit: { 
                            type: "string",
                            enum: ["individual seats", "headcount", "sharing population", "building", "floors", "specific departments"]
                          },
                          round: { 
                            type: "string",
                            enum: ["Up", "Down", "Nearest"]
                          },
                          specificDepartments: {
                            type: "array",
                            items: { type: "string" }
                          }
                        },
                        required: ["x", "y", "allocationUnit", "round", "specificDepartments"],
                        additionalProperties: false
                      },
                      issue: { type: "string" }
                    },
                    required: ["name", "category", "subcategory", "description", "size", "openEnclosed", "seats", "onByDefault", "composition", "primaryAllocation", "issue"],
                    additionalProperties: false
                  }
                }
              },
              required: ["validSpaces", "partialSpaces"],
              additionalProperties: false
            }
          }
        };

        const completion = await openai.chat.completions.create({
          model: "gpt-4o-mini-2024-07-18",
          messages,
          response_format: responseFormat
        });

        return completion.choices[0].message.content;
    } catch (error) {
        console.error("Error parsing space library:", error);
        throw error;
    }
};