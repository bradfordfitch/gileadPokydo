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
