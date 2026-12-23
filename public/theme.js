// Runs before first paint so a saved dark theme never flashes light.
try{if(localStorage.getItem('butterloop-theme')==='dark')document.documentElement.dataset.theme='dark'}catch{}
