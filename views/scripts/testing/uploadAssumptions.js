console.log("Upload Assumptions Script Running");

const sendButton = document.getElementById("sendButton");
const messageInput = document.getElementById("messageInput");
const chatMessagesContainer = document.getElementById("chatMessagesContainer");
const dropArea = document.getElementById("dropArea");
const filePreview = document.getElementById("filePreview");
const fileNameDisplay = document.getElementById("fileName");
const removeFileButton = document.getElementById("removeFile");

let chatHistory = [];
let uploadedFile = null;

// Add message to chat window
function addMessage(content, sender) {
    const message = document.createElement("div");
    message.classList.add("message", sender === "user" ? "user-message" : "ai-message");
    message.textContent = content;
    chatMessagesContainer.appendChild(message);
    chatMessagesContainer.scrollTop = chatMessagesContainer.scrollHeight;
}

// Drag-and-Drop Events
dropArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropArea.classList.add('drag-over');
});

dropArea.addEventListener('dragleave', () => {
    dropArea.classList.remove('drag-over');
});

dropArea.addEventListener('drop', (e) => {
    e.preventDefault();
    dropArea.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];

    if (validateFile(file)) {
        uploadedFile = file;
        showFilePreview(file);
    } else {
        showAlert("Invalid file type. Only XLSX files are allowed currently.", "warning");
    }
});

// Validate file type
function validateFile(file) {
    const allowedTypes = ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'];
    return allowedTypes.includes(file.type);
}

// Display file thumbnail preview
function showFilePreview(file) {
    fileNameDisplay.textContent = file.name;
    filePreview.classList.remove('d-none');
}

// Remove file from preview
removeFileButton.addEventListener('click', () => {
    uploadedFile = null;
    filePreview.classList.add('d-none');
    fileNameDisplay.textContent = '';
});

// Submit Message or File
sendButton.addEventListener('click', async () => {
    if (uploadedFile) {
        await uploadFile(uploadedFile);
    } else {
        processUserMessage();
    }
});

// Process regular text message
function processUserMessage() {
    const message = messageInput.value.trim();
    if (!message) return;

    messageInput.value = "";
    addMessage(message, "user");
    chatHistory.push({ role: "user", content: message });
}

// Upload file to server
async function uploadFile(file) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('chatHistory', JSON.stringify(chatHistory));

    try {
        const response = await fetch('/poky/spreadsheet/upload', {
            method: 'POST',
            body: formData
        });

        const data = await response.json();
        addMessage(data.message || "File uploaded successfully!", "ai");

        if (data.interpretation) {
            addMessage(`Interpretation: ${data.interpretation}`, "ai");
        }
    } catch (error) {
        console.error("Error uploading file:", error);
        addMessage("Something went wrong while uploading the file.", "ai");
    } finally {
        uploadedFile = null;
        filePreview.classList.add('d-none');
        fileNameDisplay.textContent = '';
    }
}


const showAlert = (message, type, isLoading = false) => {
    const alertPlaceholder = document.getElementById('alertPlaceholder');
    const alert = document.createElement('div');
    alert.className = `alert alert-${type} alert-dismissible fade show`;
    alert.role = 'alert';
    if (isLoading) {
        message += ` <div class="spinner-border spinner-border-sm" role="status"></div>`;
    }
    alert.innerHTML = `
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
    `;
  
    // Clear previous alerts
    while (alertPlaceholder.firstChild) {
        alertPlaceholder.removeChild(alertPlaceholder.firstChild);
    }
    alertPlaceholder.appendChild(alert);
  
    if (!isLoading) {
        setTimeout(() => {
            alert.remove();
        }, 3000);
    }
};