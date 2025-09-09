// console.log("Toggle Script")
document.addEventListener("DOMContentLoaded", () => {
    function rotateIcon(element) {
      const icon = element.querySelector("i");
    //   console.log(icon)
      icon.classList.toggle('rotated-90');
    }
  
    document.querySelectorAll(".toggle").forEach(toggle => {
        // console.log("Toggle:", toggle)
        toggle.addEventListener("click", () => {
            // console.log("toggle clicked")
            rotateIcon(toggle);
        });
    });
});