const overlay = document.querySelector("#zoverlay");

document.querySelector("#saznajviseb").onclick = () =>{
overlay.classList.add("active");
};

document.querySelector(".close").onclick = () =>{
overlay.classList.remove("active");
};

overlay.onclick = (e) => {
    if(e.target === overlay)
    {
        overlay.classList.remove("active");
    }
};
/*console.log("JS RADI!");
const overlay = document.querySelector("#zoverlay");
const saznajVise = document.querySelector("#saznajviseb");
const close = document.querySelector("#close");

saznajVise.onclick = () => {
    overlay.classList.add("active");
};

close.onclick = () => {
    overlay.classList.remove("active");
};

overlay.addEventListener("click", (e) => {
    if (e.target === overlay) {
        overlay.classList.remove("active");
    }
});*/

