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
{name:"Sky Blue",hex:"#87CEEB"}
];

function rgbToHex(r,g,b){
return"#"+[r,g,b].map(x=>{
const h=Number(x).toString(16);
return h.length===1?"0"+h:h;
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

}

red.addEventListener("input",updateColor);
green.addEventListener("input",updateColor);
blue.addEventListener("input",updateColor);

copyBtn.onclick=()=>{

navigator.clipboard.writeText(hexCode.textContent);

copyBtn.textContent="✅ Copied";

setTimeout(()=>{
copyBtn.textContent="📋 Copy";
},1500);

};

colors.forEach(color=>{

const item=document.createElement("div");
item.className="colorItem";

item.innerHTML=`
<div class="colorBox" style="background:${color.hex}"></div>

<div class="colorInfo">
<div class="colorName">${color.name}</div>
<div class="colorHex">${color.hex}</div>
</div>
`;

item.onclick=()=>{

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

updateColor();