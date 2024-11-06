const { chromium } = require('playwright');
const ejs = require('ejs');
const fs = require('fs');
const path = require('path');

const { ChartJSNodeCanvas } = require('chartjs-node-canvas');

const generateChartImage = async (categoryTotals, categoryColors) => {
    const width = 1500;
    const height = 1000;
    const chartJSNodeCanvas = new ChartJSNodeCanvas({ width, height });

    const totalRentableArea = Object.values(categoryTotals).reduce((acc, item) => acc + item.rentableArea, 0);
    const labels = Object.keys(categoryTotals);
    const data = Object.values(categoryTotals).map(item => item.rentableArea);
    let backgroundColors = []

    const backupColorClasses = ["#007bff", "#6c757d", "#28a745", "#dc3545", "#ffc107", "#17a2b8", "#f8f9fa", "#343a40"]; // Example hex codes
    let backupColorIndex = 0; // Counter for backup colors

    for (let category in categoryTotals) {
        let colorEntry = categoryColors.find(c => c.category === category);
        let currentColor = colorEntry ? colorEntry.color : null;

        if (!currentColor) {
            currentColor = backupColorClasses[backupColorIndex];
            backupColorIndex += 1;
        }

        backgroundColors.push(currentColor);
    }

    // console.log("Chart Data:")
    // console.log(data)
    // console.log("Background Colors:")
    // console.log(backgroundColors)

    const chartData = {
        labels,
        datasets: [{
            data,
            backgroundColor: backgroundColors,
        }],
    };

    const configuration = {
        type: 'doughnut',
        data: chartData,
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false, // Disable legend
                }
            },
            cutout: '50%',
            events: [], // Disable events to avoid unnecessary calculations for interactivity
        },
        plugins: [{
            id: 'customDataLabels',
            afterDraw: (chart) => {
                const ctx = chart.ctx;
                ctx.font = '55px Arial';
                ctx.fillStyle = '#ffffff';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';

                chart.data.datasets[0].data.forEach((value, index) => {
                    const meta = chart.getDatasetMeta(0);
                    const arc = meta.data[index];
                    const centerAngle = (arc.startAngle + arc.endAngle) / 2;
                    const radius = (arc.outerRadius + arc.innerRadius) / 2;
                    const x = chart.chartArea.width / 2 + Math.cos(centerAngle) * radius;
                    const y = chart.chartArea.height / 2 + Math.sin(centerAngle) * radius;
                    const percentage = Math.round((value / totalRentableArea) * 100);

                    ctx.fillText(`${percentage}%`, x, y); // Draw percentage text at calculated position
                });
            }
        }]
    };

    // Render the chart as a data URL (base64-encoded PNG)
    const image = await chartJSNodeCanvas.renderToDataURL(configuration);
    return image;
};




module.exports.generateCombinedPDF = async (templates, data) => {
    const PDFMerger = (await import('pdf-merger-js')).default;  // Dynamically import PDFMerger
    const merger = new PDFMerger();  // Initialize PDFMerger

    const browser = await chromium.launch();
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
                const categoryTotal = data.categoryTotals[categoryName];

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
