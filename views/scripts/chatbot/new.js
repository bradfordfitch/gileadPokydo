const sendButton = document.getElementById("sendButton");
const messageInput = document.getElementById("messageInput");
const chatMessagesContainer = document.getElementById("chatMessagesContainer");
let chatHistory = [];

function addMessage(content, sender, isHTML = false) {
    const message = document.createElement("div");
    message.classList.add("message", sender === "user" ? "user-message" : "ai-message");
    
    if (isHTML) {
        message.innerHTML = content; // Allows HTML content
    } else {
        message.textContent = content; // Keeps it plain text
    }

    chatMessagesContainer.appendChild(message);
    chatMessagesContainer.scrollTop = chatMessagesContainer.scrollHeight; // Auto-scroll to the bottom
}

sendButton.addEventListener("click", async () => {
    const message = messageInput.value.trim();
    if (!message) return;

    // Clear input field
    messageInput.value = "";

    const aiSpinner = document.getElementById("aiSpinner")
    aiSpinner.classList.toggle('d-none')
    sendButton.classList.toggle('d-none')

    // Display user message
    addMessage(message, "user");

    // Save user message to temporary chathistory
    chatHistory.push({ role: "user", content: message });

    try {
      // Send message to server
      const response = await fetch(
          `/api/chat`,
          {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ chatHistory }),
          }
      );

      const data = await response.json();

      console.log("DATA DATA DATA")
      console.log(data)

      if (!response.ok) {
          // Display invalid message
          addMessage(data.message || "Invalid input. Please try again.", "ai");
          chatHistory.push({ role: "assistant", content: data.message })
          return;
      }      

      // Display overall success message
      addMessage(data.message || "All actions completed successfully.", "ai");
      
      if (data.message) {
        chatHistory.push({ role: "assistant", content: data.message })
      }
        
    } catch (error) {
        console.error("Error:", error);
        addMessage("Something went wrong. Please try again.", "ai");
    } finally {
      aiSpinner.classList.toggle('d-none')
      sendButton.classList.toggle('d-none')
      console.log("***************")
      console.log("***************")
      console.log("***************")
      console.log("Chat history after a back and forth:")
      console.log(chatHistory)
    }

    

    
});

// Allow "Enter" to send the message
messageInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        event.preventDefault();
        sendButton.click();
    }
});