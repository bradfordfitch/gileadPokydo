const { chromium } = require('playwright');
const ejs = require('ejs');
const fs = require('fs');
const path = require('path');

module.exports.generateCombinedPDF = async (templates, data) => {
    const PDFMerger = (await import('pdf-merger-js')).default;  // Dynamically import PDFMerger
    const merger = new PDFMerger();  // Initialize PDFMerger

    const browser = await chromium.launch();
    const context = await browser.newContext();
    const page = await context.newPage();

    for (let i = 0; i < templates.length; i++) {
        const templateName = templates[i];
        const templatePath = path.join(__dirname, '../views/presentation', `${templateName}.ejs`);
        const templateContent = fs.readFileSync(templatePath, 'utf-8');
        const compiledTemplate = ejs.compile(templateContent);
        const htmlContent = compiledTemplate(data);

        // Set HTML content and capture the page as a PDF
        await page.setContent(htmlContent, { waitUntil: 'networkidle' });
        const pdfBuffer = await page.pdf({
            format: 'A4',
            landscape: true,
            printBackground: true
        });

        // Save each individual PDF to a temporary file
        const tempFilePath = `./temp_pdf_${i + 1}.pdf`;
        fs.writeFileSync(tempFilePath, pdfBuffer);

        // Add the file to the merger
        await merger.add(tempFilePath);
    }

    await browser.close();

    // Merge all individual PDFs into one
    const combinedPdfBuffer = await merger.saveAsBuffer();

    // Clean up temporary files
    for (let i = 0; i < templates.length; i++) {
        fs.unlinkSync(`./temp_pdf_${i + 1}.pdf`);
    }

    return combinedPdfBuffer;
};
