const { chromium } = require("playwright-chromium");
const ejs = require('ejs');
const fs = require('fs');
const path = require('path');



const generateChartImage = async (categoryTotals, categoryColors) => {
    categoryTotals = Object.fromEntries(categoryTotals)
    
    const totalRentableArea = Object.values(categoryTotals).reduce((acc, item) => acc + item.rentableArea, 0);
    const labels = Object.keys(categoryTotals);
    const data = Object.values(categoryTotals).map(item => item.rentableArea);
    const backgroundColors = [];

    const backupColorClasses = ["#007bff", "#6c757d", "#28a745", "#dc3545", "#ffc107", "#17a2b8", "#f8f9fa", "#343a40"];
    let backupColorIndex = 0;

    for (let category in categoryTotals) {
        let colorEntry = categoryColors.find(c => c.category === category);
        let currentColor = colorEntry ? colorEntry.color : backupColorClasses[backupColorIndex++];
        backgroundColors.push(currentColor);
    }

    const conicGradient = backgroundColors
        .map((color, index) => {
            const startPercent = (data.slice(0, index).reduce((a, b) => a + b, 0) / totalRentableArea) * 100;
            const endPercent = (data.slice(0, index + 1).reduce((a, b) => a + b, 0) / totalRentableArea) * 100;
            return `${color} ${startPercent}%, ${color} ${endPercent}%`;
        })
        .join(', ') + `, ${backgroundColors[backgroundColors.length - 1]} 100%`;

    const htmlContent = `
        <html>
        <body>
            <style>
                .chart-container {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    margin-top: 20px; /* Adds vertical space between the chart and other elements */
                    height: 100vh;
                }
                .donut-chart {
                    position: relative;
                    width: 600px;
                    height: 600px;
                    border-radius: 50%;
                    background: conic-gradient(${conicGradient});
                }
                .donut-chart::before {
                    content: "";
                    position: absolute;
                    top: 50%;
                    left: 50%;
                    transform: translate(-50%, -50%);
                    width: 55%; /* Inner circle size for donut effect */
                    height: 55%;
                    background: white;
                    border-radius: 50%;
                }
            </style>
            <div class="chart-container">
                <div class="donut-chart"></div>
            </div>
        </body>
        </html>`;

    const browser = await chromium.launch();
    const context = await browser.newContext({ viewport: { width: 1200, height: 1200 } });
    const page = await context.newPage();

    await page.setContent(htmlContent, { waitUntil: 'domcontentloaded' });
    const imageBuffer = await page.screenshot({ type: 'png' });
    await browser.close();

    return `data:image/png;base64,${imageBuffer.toString('base64')}`;
};

module.exports.generateCombinedPDF = async (templates, data) => {
    const PDFMerger = (await import('pdf-merger-js')).default;  // Dynamically import PDFMerger
    const merger = new PDFMerger();  // Initialize PDFMerger

    const browser = await chromium.launch({ headless: true, chromiumSandbox: false });
    const context = await browser.newContext();
    const page = await context.newPage();

    // Generate the chart image as a base64 string
    const chartImage = await generateChartImage(data.categoryTotals, data.categoryColors);

    for (let i = 0; i < templates.length; i++) {
        const templateName = templates[i];
        const templatePath = path.join(__dirname, '../views/presentation', `${templateName}.ejs`);
        const templateContent = fs.readFileSync(templatePath, 'utf-8');
        
        if (templateName === 'remainingCategories') {
            const numRemainingCategories = data.programHelper.length - 2;
            let categoryIndex = 2;

            for (let j = 0; j < numRemainingCategories; j++) {
                const currentCategory = data.programHelper[categoryIndex];
                const categoryName = currentCategory.categoryName;
                const categoryTotal = data.categoryTotals.get(categoryName);

                const compiledTemplate = ejs.compile(templateContent);
                const htmlContent = compiledTemplate({ categoryName, currentCategory, categoryTotal, ...data });

                // Set HTML content and capture each category as a separate PDF
                await page.setContent(htmlContent, { waitUntil: 'networkidle' });
                const pdfBuffer = await page.pdf({
                    format: 'A4',
                    landscape: true,
                    printBackground: true,
                });

                // Save each individual category PDF to a temporary file
                const tempFilePath = `./temp_pdf_remaining_${j + 1}.pdf`;
                fs.writeFileSync(tempFilePath, pdfBuffer);

                // Add the file to the merger
                await merger.add(tempFilePath);

                // Clean up temporary file after adding it to the merger
                fs.unlinkSync(tempFilePath);

                categoryIndex += 1;
            }
        } else {
            const compiledTemplate = ejs.compile(templateContent);
            const htmlContent = compiledTemplate({ ...data, chartImage });

            // Set HTML content and capture the page as a PDF
            await page.setContent(htmlContent, { waitUntil: 'networkidle' });
            const pdfBuffer = await page.pdf({
                format: 'A4',
                landscape: true,
                printBackground: true,
            });

            // Save each individual template PDF to a temporary file
            const tempFilePath = `./temp_pdf_${i + 1}.pdf`;
            fs.writeFileSync(tempFilePath, pdfBuffer);

            // Add the file to the merger
            await merger.add(tempFilePath);

            // Clean up temporary file after adding it to the merger
            fs.unlinkSync(tempFilePath);
        }
    }

    await browser.close();

    // Merge all individual PDFs into one
    const combinedPdfBuffer = await merger.saveAsBuffer();

    return combinedPdfBuffer;
};

module.exports.generateOnePagerPDF = async (data) => {
    const PDFMerger = (await import('pdf-merger-js')).default; // Use for multiple pages if needed
    const browser = await chromium.launch({ headless: true, chromiumSandbox: false });
    const context = await browser.newContext();
    const page = await context.newPage();
  
    // Render the EJS template
    const templatePath = path.join(__dirname, '../views/presentation/onePager.ejs');
    const templateContent = fs.readFileSync(templatePath, 'utf-8');
    const compiledTemplate = ejs.compile(templateContent);
    const htmlContent = compiledTemplate(data);
  
    // Set the rendered content in the browser
    await page.setContent(htmlContent, { waitUntil: 'networkidle' });
  
    // Generate the PDF buffer
    const pdfBuffer = await page.pdf({
      format: 'A4', // Adjust the format as needed (e.g., landscape or custom size)
      landscape: true,
      printBackground: true,
    });
  
    await browser.close();
  
    return pdfBuffer;
};
  
module.exports.generateChartImageOnePager = async (categoryTotals, categoryColors) => {
    categoryTotals = Object.fromEntries(categoryTotals);
    
    const totalRentableArea = Object.values(categoryTotals).reduce((acc, item) => acc + item.rentableArea, 0);
    const labels = Object.keys(categoryTotals);
    const data = Object.values(categoryTotals).map(item => item.rentableArea);
    const backgroundColors = [];

    const backupColorClasses = ["#007bff", "#6c757d", "#28a745", "#dc3545", "#ffc107", "#17a2b8", "#f8f9fa", "#343a40"];
    let backupColorIndex = 0;

    for (let category in categoryTotals) {
        let colorEntry = categoryColors.find(c => c.category === category);
        let currentColor = colorEntry ? colorEntry.color : backupColorClasses[backupColorIndex++];
        backgroundColors.push(currentColor);
    }

    const conicGradient = backgroundColors
        .map((color, index) => {
            const startPercent = (data.slice(0, index).reduce((a, b) => a + b, 0) / totalRentableArea) * 100;
            const endPercent = (data.slice(0, index + 1).reduce((a, b) => a + b, 0) / totalRentableArea) * 100;
            return `${color} ${startPercent}%, ${color} ${endPercent}%`;
        })
        .join(', ') + `, ${backgroundColors[backgroundColors.length - 1]} 100%`;

    const htmlContent = `
        <html>
        <body>
            <style>
                .chart-container {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    margin-top: 20px;
                    height: 100vh;
                }
                .donut-chart {
                    position: relative;
                    width: 900px; /* Increased size */
                    height: 900px; /* Increased size */
                    border-radius: 50%;
                    background: conic-gradient(${conicGradient});
                }
                .donut-chart::before {
                    content: "";
                    position: absolute;
                    top: 50%;
                    left: 50%;
                    transform: translate(-50%, -50%);
                    width: 60%; /* Inner circle size for donut effect */
                    height: 60%;
                    background: white;
                    border-radius: 50%;
                }
                .label {
                    position: absolute;
                    transform: translate(-50%, -50%);
                    font-family: Arial, sans-serif;
                    font-size: 18px;
                    text-align: center;
                }
            </style>
            <div class="chart-container">
                <div class="donut-chart"></div>
            </div>
        </body>
        </html>`;

    const browser = await chromium.launch();
    const context = await browser.newContext({ viewport: { width: 1100, height: 1100 } }); // Increased viewport
    const page = await context.newPage();

    await page.setContent(htmlContent, { waitUntil: 'domcontentloaded' });
    const imageBuffer = await page.screenshot({ type: 'png' });
    await browser.close();

    return `data:image/png;base64,${imageBuffer.toString('base64')}`;
};

function getBrightness(colorHex) {
    // Remove the hash at the start if it's there
    colorHex = colorHex.replace('#', '');
  
    // Parse the r, g, b values
    const r = parseInt(colorHex.substr(0, 2), 16);
    const g = parseInt(colorHex.substr(2, 2), 16);
    const b = parseInt(colorHex.substr(4, 2), 16);
  
    // Calculate brightness using YIQ equation
    return ((r * 299) + (g * 587) + (b * 114)) / 1000;
}
  
// Function to determine the font color based on the brightness
function fontColorBasedOnBrightness(colorHex) {
    // Dark background, return white; light background, return black
    return getBrightness(colorHex) > 128 ? '#000000' : '#FFFFFF';
}
