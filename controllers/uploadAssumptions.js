const xlsx = require('xlsx');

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
