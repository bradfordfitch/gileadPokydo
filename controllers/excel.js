const xlsx = require('xlsx');

/**
 * Process an Excel file for interview chat context
 * @param {Object} file - Multer file object
 * @param {Number} maxCells - Maximum number of cells to include (default: 500)
 * @returns {Object} { data: string, warnings: [], stats: {rows, cols, sheets} }
 */
module.exports.processInterviewExcel = function(file, maxCells = 500) {
    try {
        const filePath = file.path;

        // Read the workbook
        const workbook = xlsx.readFile(filePath);
        const sheetNames = workbook.SheetNames;

        const warnings = [];

        // Warn if multiple sheets
        if (sheetNames.length > 1) {
            warnings.push(`Excel file has ${sheetNames.length} sheets. Only the first sheet ("${sheetNames[0]}") will be used.`);
        }

        // Get first sheet data as array of arrays
        const firstSheetName = sheetNames[0];
        const sheetData = xlsx.utils.sheet_to_json(
            workbook.Sheets[firstSheetName],
            { header: 1, defval: '' }  // header: 1 returns arrays, defval fills empty cells
        );

        // Remove completely empty rows
        const nonEmptyRows = sheetData.filter(row =>
            row.some(cell => cell !== '' && cell !== null && cell !== undefined)
        );

        if (nonEmptyRows.length === 0) {
            throw new Error('Excel file appears to be empty');
        }

        // Calculate dimensions
        const rowCount = nonEmptyRows.length;
        const colCount = Math.max(...nonEmptyRows.map(row => row.length));
        const totalCells = rowCount * colCount;

        let processedRows = nonEmptyRows;

        // Check if exceeds max cells
        if (totalCells > maxCells) {
            // Calculate how many rows we can include
            const maxRows = Math.floor(maxCells / colCount);
            processedRows = nonEmptyRows.slice(0, maxRows);

            warnings.push(
                `Excel data exceeds ${maxCells} cells limit. ` +
                `Only the first ${maxRows} rows (out of ${rowCount}) will be used.`
            );
        }

        // Format as CSV-style text (simple and compact for prompts)
        const formattedData = processedRows
            .map(row => row.map(cell => {
                // Handle cells that might contain commas or quotes
                const cellStr = String(cell);
                if (cellStr.includes(',') || cellStr.includes('"') || cellStr.includes('\n')) {
                    return `"${cellStr.replace(/"/g, '""')}"`;  // Escape quotes
                }
                return cellStr;
            }).join(','))
            .join('\n');

        // Wrap in context for the prompt
        const dataWithContext = `
EXCEL DATA PROVIDED BY USER:
The user has uploaded an Excel file with the following data:

${formattedData}

**IMPORTANT FORMATTING NOTES FOR EXCEL DATA:**
- **Percentages**: If you see decimal values (like 0.04, 0.1, 0.25) that represent percentages, convert them to 0-100 integers (4, 10, 25). The application expects percentages as whole numbers from 0-100, NOT decimals.
- **Growth Rates**: Department growth rates and similar percentage fields should be whole numbers (e.g., 10 for 10% growth), not decimals (0.1).
- **Headcount**: Should always be whole numbers (no decimals).
- When in doubt, if a decimal value < 1 appears to be a percentage based on context (column headers, related values), multiply by 100.

END OF EXCEL DATA
`.trim();

        return {
            data: dataWithContext,
            warnings: warnings,
            stats: {
                rows: processedRows.length,
                cols: colCount,
                sheets: sheetNames.length,
                truncated: totalCells > maxCells
            }
        };

    } catch (error) {
        console.error('Error processing Excel file:', error);
        throw new Error('Failed to process Excel file. It may be corrupted, password-protected, or not a valid Excel file.');
    }
};
