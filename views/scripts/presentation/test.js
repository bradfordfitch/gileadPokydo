async function exportPDF() {
    try {
      const response = await fetch('/export-pdf', { method: 'POST' });
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);

      // Trigger download
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Pokydo_Report.pdf';
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error exporting PDF:', error);
    }
}

const exportButton = document.getElementById("exportButton")

exportButton.addEventListener("click", () => {
    exportPDF();
})