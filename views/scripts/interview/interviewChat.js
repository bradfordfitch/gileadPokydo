console.log("Interview Chat Loaded");

// Global scroll management function
function scrollToBottom(smooth = true) {
    const chatContainer = document.getElementById('chatMessagesContainer');
    if (!chatContainer) return;
    
    if (smooth) {
        chatContainer.scrollTo({
            top: chatContainer.scrollHeight,
            behavior: 'smooth'
        });
    } else {
        chatContainer.scrollTop = chatContainer.scrollHeight;
    }
}

// Check if user is near the bottom (within 100px)
function isNearBottom() {
    const chatContainer = document.getElementById('chatMessagesContainer');
    if (!chatContainer) return true;
    
    const threshold = 100;
    const position = chatContainer.scrollTop + chatContainer.clientHeight;
    const height = chatContainer.scrollHeight;
    return (height - position) < threshold;
}

document.addEventListener('DOMContentLoaded', function() {
    const textarea = document.getElementById('messageInput');
    const chatInput = document.getElementById('chatInput');
    const chatSpacer = document.getElementById('chatSpacer');
    const chatContainer = document.getElementById('chatMessagesContainer');
    
    let wasNearBottom = true;
    
    function updateSpacerHeight() {
        // Get the actual height of the chat input including padding and borders
        const inputHeight = chatInput.offsetHeight;
        // Add extra buffer: input height + bottom position + smaller padding
        const totalBuffer = inputHeight + 40 + 10; // 40px is bottom position, 10px extra buffer (reduced from 20px)
        chatSpacer.style.minHeight = totalBuffer + 'px';
    }
    
    function autoResize() {
        // Store scroll position before resize
        wasNearBottom = isNearBottom();
        
        textarea.style.height = 'auto';
        textarea.style.height = Math.min(textarea.scrollHeight, 180) + 'px';
        updateSpacerHeight();
        
        // If user was near bottom, keep them there
        if (wasNearBottom) {
            scrollToBottom(false); // Instant scroll while typing
        }
    }
    
    // Auto-resize handlers
    textarea.addEventListener('input', function() {
        autoResize();
        // Optional: Keep scrolled to bottom while typing if already there
        if (wasNearBottom) {
            scrollToBottom(false);
        }
    });
    
    textarea.addEventListener('paste', function() {
        setTimeout(() => {
            autoResize();
            if (wasNearBottom) {
                scrollToBottom(false);
            }
        }, 0);
    });
    
    // Track scroll position
    chatContainer.addEventListener('scroll', function() {
        wasNearBottom = isNearBottom();
    });
    
    // Initial setup
    updateSpacerHeight();
    scrollToBottom(false); // Scroll to bottom on load (instant)
    
    // Update spacer height on window resize
    window.addEventListener('resize', function() {
        updateSpacerHeight();
        if (wasNearBottom) {
            scrollToBottom(false);
        }
    });
    
    // Observe changes to the chat input element
    const resizeObserver = new ResizeObserver(entries => {
        updateSpacerHeight();
        if (wasNearBottom) {
            scrollToBottom(false);
        }
    });
    resizeObserver.observe(chatInput);
});

// Helper function to add messages
function addUserMessage(text, userInitials = 'BF') {
    const chatContainer = document.getElementById('chatMessagesContainer');
    const chatSpacer = document.getElementById('chatSpacer');
    
    const messageDiv = document.createElement('div');
    messageDiv.className = 'userMessage';
    messageDiv.innerHTML = `
        <div class="user-avatar">
            <span>${userInitials}</span>
        </div>
        <div class="user-content">
            <p>${text}</p>
        </div>
    `;
    
    // Insert before the spacer
    chatContainer.insertBefore(messageDiv, chatSpacer);
    
    // Smooth scroll to bottom for new messages
    scrollToBottom(true);
}

function addAIMessage(text) {
    const chatContainer = document.getElementById('chatMessagesContainer');
    const chatSpacer = document.getElementById('chatSpacer');
    
    const messageDiv = document.createElement('div');
    messageDiv.className = 'aiMessage';
    messageDiv.innerHTML = `
        <div class="ai-content">
            <p>${text}</p>
        </div>
    `;
    
    // Insert before the spacer
    chatContainer.insertBefore(messageDiv, chatSpacer);
    
    // Smooth scroll to bottom for new messages
    scrollToBottom(true);
}

