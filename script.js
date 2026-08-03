const red=document.getElementById("red");
const green=document.getElementById("green");
const blue=document.getElementById("blue");

const rValue=document.getElementById("rValue");
const gValue=document.getElementById("gValue");
const bValue=document.getElementById("bValue");

const preview=document.getElementById("preview");
const hexCode=document.getElementById("hexCode");
const copyBtn=document.getElementById("copyBtn");
const colorList=document.getElementById("colorList");

const rgbMode=document.getElementById("rgbMode");
const wheelMode=document.getElementById("wheelMode");

const rgbPanel=document.getElementById("rgbPanel");
const wheelPanel=document.getElementById("wheelPanel");

const colorWheel=document.getElementById("colorWheel");

function rgbToHex(r,g,b){
return"#"+[r,g,b].map(x=>{
const h=Number(x).toString(16);
return h.length==1?"0"+h:h;
}).join("").toUpperCase();
}

function hexToRgb(hex){
hex=hex.replace("#","");

return{
r:parseInt(hex.substring(0,2),16),
g:parseInt(hex.substring(2,4),16),
b:parseInt(hex.substring(4,6),16)
};
}

function updateColor(){

const r=parseInt(red.value);
const g=parseInt(green.value);
const b=parseInt(blue.value);

rValue.textContent=r;
gValue.textContent=g;
bValue.textContent=b;

const hex=rgbToHex(r,g,b);

preview.style.background=hex;
hexCode.textContent=hex;
colorWheel.value=hex;

}

red.oninput=updateColor;
green.oninput=updateColor;
blue.oninput=updateColor;

colorWheel.oninput=function(){

const rgb=hexToRgb(this.value);

red.value=rgb.r;
green.value=rgb.g;
blue.value=rgb.b;

updateColor();

};

rgbMode.onclick=function(){

rgbMode.classList.add("active");
wheelMode.classList.remove("active");

rgbPanel.style.display="block";

document.querySelectorAll(".sliderBox").forEach(e=>{
e.style.display="block";
});

wheelPanel.style.display="none";

};

wheelMode.onclick=function(){

wheelMode.classList.add("active");
rgbMode.classList.remove("active");

rgbPanel.style.display="block";

document.querySelectorAll(".sliderBox").forEach(e=>{
e.style.display="none";
});

wheelPanel.style.display="flex";

};

copyBtn.onclick=function(){

navigator.clipboard.writeText(hexCode.textContent);

copyBtn.innerHTML="✅ Copied";

setTimeout(function(){

copyBtn.innerHTML="📋 Copy";

},1500);

};

const colors=[

{name:"White",hex:"#FFFFFF"},
{name:"Black",hex:"#000000"},
{name:"Red",hex:"#FF0000"},
{name:"Green",hex:"#00FF00"},
{name:"Blue",hex:"#0000FF"},
{name:"Yellow",hex:"#FFFF00"},
{name:"Cyan",hex:"#00FFFF"},
{name:"Magenta",hex:"#FF00FF"},
{name:"Orange",hex:"#FFA500"},
{name:"Purple",hex:"#800080"},
{name:"Pink",hex:"#FFC0CB"},
{name:"Brown",hex:"#A52A2A"},
{name:"Gray",hex:"#808080"},
{name:"Silver",hex:"#C0C0C0"},
{name:"Gold",hex:"#FFD700"},
{name:"Navy",hex:"#000080"},
{name:"Lime",hex:"#32CD32"},
{name:"Teal",hex:"#008080"},
{name:"Olive",hex:"#808000"},
{name:"Maroon",hex:"#800000"},
{name:"Violet",hex:"#EE82EE"},
{name:"Indigo",hex:"#4B0082"},
{name:"Coral",hex:"#FF7F50"},
{name:"Chocolate",hex:"#D2691E"},
{name:"Sky Blue",hex:"#87CEEB"},
{name:"Crimson",hex:"#DC143C"},
{name:"Turquoise",hex:"#40E0D0"},
{name:"Khaki",hex:"#F0E68C"},
{name:"Salmon",hex:"#FA8072"},
{name:"Lavender",hex:"#E6E6FA"}
];

colors.forEach(function(color){

const item=document.createElement("div");

item.className="colorItem";

item.innerHTML=`
<div class="colorBox" style="background:${color.hex}"></div>

<div class="colorInfo">
<div class="colorName">${color.name}</div>
<div class="colorHex">${color.hex}</div>
</div>
`;

item.onclick=function(){

colorWheel.value=color.hex;

const rgb=hexToRgb(color.hex);

red.value=rgb.r;
green.value=rgb.g;
blue.value=rgb.b;

updateColor();

window.scrollTo({
top:0,
behavior:"smooth"
});

};

colorList.appendChild(item);

});

function setColorFromHex(hex){

const rgb=hexToRgb(hex);

red.value=rgb.r;
green.value=rgb.g;
blue.value=rgb.b;

updateColor();

}

function randomColor(){

const r=Math.floor(Math.random()*256);
const g=Math.floor(Math.random()*256);
const b=Math.floor(Math.random()*256);

red.value=r;
green.value=g;
blue.value=b;

updateColor();

}

window.addEventListener("load",function(){

rgbPanel.style.display="block";
wheelPanel.style.display="none";

rgbMode.classList.add("active");
wheelMode.classList.remove("active");

setColorFromHex("#000000");

});

document.addEventListener("keydown",function(e){

if(e.key==="c" && e.ctrlKey){

e.preventDefault();

navigator.clipboard.writeText(hexCode.textContent);

copyBtn.innerHTML="✅ Copied";

setTimeout(function(){

copyBtn.innerHTML="📋 Copy";

},1500);

}

});

updateColor();