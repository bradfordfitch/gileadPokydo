const sendButton = document.getElementById("sendButton");
const messageInput = document.getElementById("messageInput");

// Function to send the message
function sendMessage() {
    const message = messageInput.value.trim();
    if (!message) return;

    // Display user's message
    displayMessage(message, "user");

    // Simulate fetching the ChatGPT response (you'll call your API here)
    fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
    })
        .then((response) => response.json())
        .then((data) => {
            // Display ChatGPT's response
            displayMessage(data.reply, "ai");
        })
        .catch((error) => {
            console.error("Error:", error);
            displayMessage("Something went wrong. Please try again.", "ai");
        });

    // Clear the input field
    messageInput.value = "";
}

// Add event listener to send button
sendButton.addEventListener("click", sendMessage);

// Add event listener for Enter key
messageInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        event.preventDefault(); // Prevent default form submission
        sendMessage(); // Call the sendMessage function
    }
});



// Helper function to display messages in the chat
function displayMessage(content, sender) {
    const container = document.getElementById("chatMessagesContainer");
    const messageElement = document.createElement("div");

    // Add classes for styling based on the sender
    messageElement.classList.add("message", sender === "user" ? "user-message" : "ai-message");
    container.appendChild(messageElement);

    if (sender === "user") {
        // User messages display instantly
        messageElement.textContent = content;
        container.scrollTop = container.scrollHeight; // Scroll to the latest message
    } else if (sender === "ai") {
        // AI messages type word by word
        const words = content.split(" ");
        let index = 0;

        function typeWord() {
            if (index < words.length) {
                messageElement.textContent += (index > 0 ? " " : "") + words[index];
                index++;
                setTimeout(typeWord, 100); // Adjust typing speed (100ms per word)
            } else {
                container.scrollTop = container.scrollHeight; // Scroll to the latest message
            }
        }

        typeWord(); // Start the typing effect
    }
}

