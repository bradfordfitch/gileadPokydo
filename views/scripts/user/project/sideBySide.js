const projectId = document.getElementById("data").getAttribute("project-id");
const currencySymbol = document.getElementById("data").getAttribute("currency-symbol");

const selectRowCategoryModal = document.getElementById("selectRowCategoryModal");
const mySelectRowCategoryModal = new bootstrap.Modal(selectRowCategoryModal);

document.addEventListener('DOMContentLoaded', function () {
    // Select all collapse buttons
    const collapseButtons = document.querySelectorAll('a[data-bs-toggle="collapse"]');
  
    // Add click event listener to each button
    collapseButtons.forEach(function (button) {
      button.addEventListener('click', function () {
        console.log("Heyoo")
        // Find the caret icon within the clicked button
        const icon = button.querySelector('.rotate-icon');
        
        // Toggle the 'rotate' class on the icon
        if (icon) {
          icon.classList.toggle('rotate');
        }
      });
    });
});

document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.measureName').forEach(cell => {
      cell.addEventListener('mouseenter', () => {
        const removeBtn = cell.querySelector('.remove-btn');
        removeBtn.classList.remove('d-none');
      });
      cell.addEventListener('mouseleave', () => {
        const removeBtn = cell.querySelector('.remove-btn');
        removeBtn.classList.add('d-none');
      });
    });

    document.querySelectorAll('.remove-btn').forEach(btn => {
        btn.addEventListener("click", () => {
            const measureId = btn.getAttribute("measure-id")
            removeMeasure(measureId);
        })
    })

    document.getElementById("addNewMeasuresButton").addEventListener("click", () => {
        mySelectRowCategoryModal.show();
    })
});

const removeMeasure = (measureId) => {
    const url = `/user/projects/${projectId}/removeMeasure/${measureId}`

    fetch(url, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        }
    })
    .then(response => {
        if (!response.ok) {
          throw new Error('Network response was not ok');
        }
        document.getElementById(`row-${measureId}`).remove();
        showAlert('Measure removed from analysis', 'success');  
        return response.json();
    })
    .catch(error => {
        showAlert('Error removing measure', 'danger');
    });
}

// function showAlert(message, type) {
//     const alertPlaceholder = document.getElementById('alertPlaceholder');
//     const alert = document.createElement('div');
//     alert.className = `alert alert-${type} alert-dismissible fade show`;
//     alert.role = 'alert';
//     alert.innerHTML = `
//       ${message}
//       <button type="-button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
//     `;
  
//     alertPlaceholder.appendChild(alert);
  
//     setTimeout(() => {
//       alert.remove();
//     }, 3000);
// }

document.addEventListener('DOMContentLoaded', () => {
    let selectedMeasures = [];
  
    const updateHiddenInputs = () => {
      const form = document.getElementById("addMeasureForm");
      form.querySelectorAll('input[name="measures[]"]').forEach(input => input.remove());
      selectedMeasures.forEach(measureId => {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = 'measures[]';
        input.value = measureId;
        form.appendChild(input);
      });
    };
  
    const handleBadgeClick = (badge, measureId) => {
      const icon = badge.querySelector('i');
      const isSelected = selectedMeasures.includes(measureId);
      
      if (isSelected) {
        selectedMeasures = selectedMeasures.filter(id => id !== measureId);
        icon.className = 'bi bi-plus-circle';
      } else {
        selectedMeasures.push(measureId);
        icon.className = 'bi bi-check-circle';
      }
      
      updateHiddenInputs();
    };
  
    document.querySelectorAll('#selectRowCategoryModal .badge').forEach(badge => {
      badge.addEventListener('click', () => {
        const measureId = badge.closest('li').id.replace('measure-', '');
        handleBadgeClick(badge, measureId);
      });
    });
  });
  
  document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('addMeasureForm');
    const submitButton = document.getElementById('addNewCategoryButton');
  
    submitButton.addEventListener('click', () => {
      form.submit(); // This will submit the form with id="addMeasureForm"
    });
  });

// Drag and Drop Stuff
const draggables = document.querySelectorAll('.tableRow');
const containers = document.querySelectorAll('tbody');

draggables.forEach(draggable => {
    draggable.addEventListener('dragstart', e => {
        e.target.closest('.tableRow').classList.add('dragging');
    });

    draggable.addEventListener('dragend', e => {
        e.target.closest('.tableRow').classList.remove('dragging');
        updateMeasureOrder();
    });
});

containers.forEach(container => {
    container.addEventListener('dragover', e => {
        e.preventDefault();
        const afterElement = getDragAfterElement(container, e.clientY);
        const draggable = container.querySelector('.dragging');
        if (afterElement == null) {
            container.appendChild(draggable);
        } else {
            container.insertBefore(draggable, afterElement);
        }
    });
});

function getDragAfterElement(container, y) {
    const draggableElements = [...container.querySelectorAll('.tableRow:not(.dragging)')];

    return draggableElements.reduce((closest, child) => {
        const box = child.getBoundingClientRect();
        const offset = y - box.top - box.height / 2;
        if (offset < 0 && offset > closest.offset) {
            return { offset: offset, element: child };
        } else {
            return closest;
        }
    }, { offset: Number.NEGATIVE_INFINITY }).element;
}

function updateMeasureOrder() {
  const orderData = Array.from(document.querySelectorAll('.tableRow'))
    .map((row, index) => ({ measureId: row.id.replace('row-', ''), order: index }));

  fetch(`/user/projects/${projectId}/updateMeasureOrder`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest'
    },
    body: JSON.stringify({ orderData })
  })
  .then(response => {
    if (!response.ok) {
      throw new Error('Network response was not ok');
    }
    showAlert('Order updated successfully', 'success');
    return response.json();
  })
  .catch(error => {
    showAlert('Error updating order', 'danger');
  });
}

document.addEventListener("DOMContentLoaded", () => {
  const totalCost = document.getElementById(`td-totalCost`)
  let finalText;
  if (totalCost) {
    const currentText = totalCost.innerText
    finalText = `${currentText}: ${currencySymbol}`
    totalCost.innerHTML = `
      ${finalText} <span class="badge text-bg-danger remove-btn d-none" measure-id="totalCost"><i class="bi bi-x-circle"></i></span>
    `
  }

})

function debounce(func, wait) {
  let timeout;
  return function(...args) {
      clearTimeout(timeout);
      timeout = setTimeout(() => func.apply(this, args), wait);
  };
}

document.addEventListener('DOMContentLoaded', () => {
  const currentStateInputs = document.querySelectorAll('input[name^="currentState-"]');

  const saveCurrentState = debounce(function(input) {
      const measureId = input.name.split('-')[1];
      const currentState = input.value;
      const projectId = document.getElementById('data').getAttribute('project-id');

      currentStateInputs.forEach(input => input.disabled = true);

      showAlert('Saving current state...', 'primary', true); // True for loading indicator

      fetch(`/user/projects/${projectId}/addCurrentState/${measureId}`, {
          method: 'PUT',
          headers: {
              'Content-Type': 'application/json',
              'X-Requested-With': 'XMLHttpRequest'
          },
          body: JSON.stringify({ currentState })
      })
      .then(response => response.json())
      .then(data => {
          // Convert input field to text
          input.outerHTML = `<span class="currentStateSpan" data-measure-id="${measureId}">${currentState}</span>`;

          // Reattach click listener to the new span
          document.querySelector(`span[data-measure-id="${measureId}"]`).addEventListener('click', textToInput);

          showAlert(data.message, 'success');
      })
      .catch(error => {
          showAlert('Error saving current state', 'danger');
      })
      .finally(() => {
          currentStateInputs.forEach(input => input.disabled = false);
      });
  }, 1200);

  currentStateInputs.forEach(input => {
      input.addEventListener('input', () => saveCurrentState(input));
  });

  const textToInput = (event) => {
      const span = event.target;
      const measureId = span.getAttribute('data-measure-id');
      const currentStateValue = span.textContent;
      const inputHtml = `<input type="text" class="form-control text-center" name="currentState-${measureId}" value="${currentStateValue}">`;
      span.outerHTML = inputHtml;

      const newInput = document.querySelector(`input[name="currentState-${measureId}"]`);
      newInput.focus();
      newInput.addEventListener('input', () => saveCurrentState(newInput));
  };

  document.querySelectorAll('.currentStateSpan').forEach(span => {
      span.addEventListener('click', textToInput);
  });
});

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

document.addEventListener('DOMContentLoaded', () => {
  const toggleBtn = document.getElementById('toggleCurrentStateVisibility');
  const currentStateColumns = document.querySelectorAll('.currentStateColumn');
  let isVisible = true; // Initial state is visible

  toggleBtn.addEventListener('click', () => {
      currentStateColumns.forEach(col => {
          col.style.display = isVisible ? 'none' : '';
      });
      isVisible = !isVisible;

      // Swap the icon based on visibility
      const icon = toggleBtn.querySelector('i');
      icon.className = isVisible ? 'bi bi-eye-fill' : 'bi bi-eye-slash-fill';
  });
});
