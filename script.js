const rgbBtn=document.getElementById("rgbBtn");
const wheelBtn=document.getElementById("wheelBtn");

const rgbPanel=document.getElementById("rgbPanel");
const wheelPanel=document.getElementById("wheelPanel");

const red=document.getElementById("red");
const green=document.getElementById("green");
const blue=document.getElementById("blue");

const rValue=document.getElementById("rValue");
const gValue=document.getElementById("gValue");
const bValue=document.getElementById("bValue");

const preview=document.getElementById("preview");

const hexCode=document.getElementById("hexCode");

const copyBtn=document.getElementById("copyBtn");

const colorWheel=document.getElementById("colorWheel");

const colorGrid=document.getElementById("colorGrid");

function rgbToHex(r,g,b){

return"#"+[r,g,b].map(v=>{

let h=Number(v).toString(16);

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

function updateUI(){

const r=parseInt(red.value);

const g=parseInt(green.value);

const b=parseInt(blue.value);

rValue.textContent=r;

gValue.textContent=g;

bValue.textContent=b;

const hex=rgbToHex(r,g,b);

preview.style.background=hex;

hexCode.value=hex;

colorWheel.value=hex;

}

red.oninput=updateUI;

green.oninput=updateUI;

blue.oninput=updateUI;

colorWheel.oninput=function(){

const rgb=hexToRgb(this.value);

red.value=rgb.r;

green.value=rgb.g;

blue.value=rgb.b;

updateUI();

};

rgbBtn.onclick=function(){

rgbBtn.classList.add("active");

wheelBtn.classList.remove("active");

document.querySelectorAll(".slider").forEach(s=>{
s.style.display="block";
});

rgbPanel.style.display="block";

wheelPanel.style.display="none";

};

wheelBtn.onclick=function(){

wheelBtn.classList.add("active");

rgbBtn.classList.remove("active");

rgbPanel.style.display="block";

document.querySelectorAll(".slider").forEach(s=>{
s.style.display="none";
});

wheelPanel.style.display="flex";

};

copyBtn.onclick=function(){

navigator.clipboard.writeText(hexCode.value);

copyBtn.innerHTML="✅ Copied";

setTimeout(()=>{

copyBtn.innerHTML="📋 Copy";

},1500);

};

const colors=[

{name:"White",hex:"#FFFFFF"},
{name:"Black",hex:"#000000"},
{name:"Red",hex:"#FF0000"},
{name:"Lime",hex:"#00FF00"},
{name:"Blue",hex:"#0000FF"},
{name:"Yellow",hex:"#FFFF00"},
{name:"Cyan",hex:"#00FFFF"},
{name:"Magenta",hex:"#FF00FF"},
{name:"Silver",hex:"#C0C0C0"},
{name:"Gray",hex:"#808080"},
{name:"Maroon",hex:"#800000"},
{name:"Olive",hex:"#808000"},
{name:"Green",hex:"#008000"},
{name:"Purple",hex:"#800080"},
{name:"Teal",hex:"#008080"},
{name:"Navy",hex:"#000080"},
{name:"Orange",hex:"#FFA500"},
{name:"AliceBlue",hex:"#F0F8FF"},
{name:"AntiqueWhite",hex:"#FAEBD7"},
{name:"Aqua",hex:"#00FFFF"},
{name:"Aquamarine",hex:"#7FFFD4"},
{name:"Azure",hex:"#F0FFFF"},
{name:"Beige",hex:"#F5F5DC"},
{name:"Bisque",hex:"#FFE4C4"},
{name:"BlanchedAlmond",hex:"#FFEBCD"},
{name:"BlueViolet",hex:"#8A2BE2"},
{name:"Brown",hex:"#A52A2A"},
{name:"BurlyWood",hex:"#DEB887"},
{name:"CadetBlue",hex:"#5F9EA0"},
{name:"Chartreuse",hex:"#7FFF00"},
{name:"Chocolate",hex:"#D2691E"},
{name:"Coral",hex:"#FF7F50"},
{name:"CornflowerBlue",hex:"#6495ED"},
{name:"Cornsilk",hex:"#FFF8DC"},
{name:"Crimson",hex:"#DC143C"},
{name:"DarkBlue",hex:"#00008B"},
{name:"DarkCyan",hex:"#008B8B"},
{name:"DarkGoldenRod",hex:"#B8860B"},
{name:"DarkGray",hex:"#A9A9A9"},
{name:"DarkGreen",hex:"#006400"},
{name:"DarkKhaki",hex:"#BDB76B"},
{name:"DarkMagenta",hex:"#8B008B"},
{name:"DarkOliveGreen",hex:"#556B2F"},
{name:"DarkOrange",hex:"#FF8C00"},
{name:"DarkOrchid",hex:"#9932CC"},
{name:"DarkRed",hex:"#8B0000"},
{name:"DarkSalmon",hex:"#E9967A"},
{name:"DarkSeaGreen",hex:"#8FBC8F"},
{name:"DarkSlateBlue",hex:"#483D8B"},
{name:"DarkSlateGray",hex:"#2F4F4F"},
{name:"DarkTurquoise",hex:"#00CED1"},
{name:"DarkViolet",hex:"#9400D3"},
{name:"DeepPink",hex:"#FF1493"},
{name:"DeepSkyBlue",hex:"#00BFFF"},
{name:"DimGray",hex:"#696969"},
{name:"DodgerBlue",hex:"#1E90FF"},
{name:"FireBrick",hex:"#B22222"},
{name:"FloralWhite",hex:"#FFFAF0"},
{name:"ForestGreen",hex:"#228B22"},
{name:"Fuchsia",hex:"#FF00FF"},
{name:"Gainsboro",hex:"#DCDCDC"},
{name:"GhostWhite",hex:"#F8F8FF"},
{name:"Gold",hex:"#FFD700"},
{name:"GoldenRod",hex:"#DAA520"},
{name:"GreenYellow",hex:"#ADFF2F"},
{name:"HoneyDew",hex:"#F0FFF0"},
{name:"HotPink",hex:"#FF69B4"},
{name:"IndianRed",hex:"#CD5C5C"},
{name:"Indigo",hex:"#4B0082"},
{name:"Ivory",hex:"#FFFFF0"},
{name:"Khaki",hex:"#F0E68C"},
{name:"Lavender",hex:"#E6E6FA"},
{name:"LavenderBlush",hex:"#FFF0F5"},
{name:"LawnGreen",hex:"#7CFC00"},
{name:"LemonChiffon",hex:"#FFFACD"},
{name:"LightBlue",hex:"#ADD8E6"},
{name:"LightCoral",hex:"#F08080"},
{name:"LightCyan",hex:"#E0FFFF"},
{name:"LightGoldenRodYellow",hex:"#FAFAD2"},
{name:"LightGray",hex:"#D3D3D3"},
{name:"LightGreen",hex:"#90EE90"},
{name:"LightPink",hex:"#FFB6C1"},
{name:"LightSalmon",hex:"#FFA07A"},
{name:"LightSeaGreen",hex:"#20B2AA"},
{name:"LightSkyBlue",hex:"#87CEFA"},
{name:"LightSlateGray",hex:"#778899"},
{name:"LightSteelBlue",hex:"#B0C4DE"},
{name:"LightYellow",hex:"#FFFFE0"},
{name:"Linen",hex:"#FAF0E6"},
{name:"MediumAquaMarine",hex:"#66CDAA"},
{name:"MediumBlue",hex:"#0000CD"},
{name:"MediumOrchid",hex:"#BA55D3"},
{name:"MediumPurple",hex:"#9370DB"},
{name:"MediumSeaGreen",hex:"#3CB371"},
{name:"MediumSlateBlue",hex:"#7B68EE"},
{name:"MediumSpringGreen",hex:"#00FA9A"},
{name:"MediumTurquoise",hex:"#48D1CC"},
{name:"MediumVioletRed",hex:"#C71585"},
{name:"MidnightBlue",hex:"#191970"},
{name:"MintCream",hex:"#F5FFFA"},
{name:"MistyRose",hex:"#FFE4E1"},
{name:"Moccasin",hex:"#FFE4B5"},
{name:"NavajoWhite",hex:"#FFDEAD"},
{name:"OldLace",hex:"#FDF5E6"},
{name:"OliveDrab",hex:"#6B8E23"},
{name:"OrangeRed",hex:"#FF4500"},
{name:"Orchid",hex:"#DA70D6"},
{name:"PaleGoldenRod",hex:"#EEE8AA"},
{name:"PaleGreen",hex:"#98FB98"},
{name:"PaleTurquoise",hex:"#AFEEEE"},
{name:"PaleVioletRed",hex:"#DB7093"},
{name:"PapayaWhip",hex:"#FFEFD5"},
{name:"PeachPuff",hex:"#FFDAB9"},
{name:"Peru",hex:"#CD853F"},
{name:"Plum",hex:"#DDA0DD"},
{name:"PowderBlue",hex:"#B0E0E6"},
{name:"RosyBrown",hex:"#BC8F8F"},
{name:"RoyalBlue",hex:"#4169E1"},
{name:"SaddleBrown",hex:"#8B4513"},
{name:"Salmon",hex:"#FA8072"},
{name:"SandyBrown",hex:"#F4A460"},
{name:"SeaGreen",hex:"#2E8B57"},
{name:"SeaShell",hex:"#FFF5EE"},
{name:"Sienna",hex:"#A0522D"},
{name:"SkyBlue",hex:"#87CEEB"},
{name:"SlateBlue",hex:"#6A5ACD"},
{name:"SlateGray",hex:"#708090"},
{name:"Snow",hex:"#FFFAFA"},
{name:"SpringGreen",hex:"#00FF7F"},
{name:"SteelBlue",hex:"#4682B4"},
{name:"Tan",hex:"#D2B48C"},
{name:"Thistle",hex:"#D8BFD8"},
{name:"Tomato",hex:"#FF6347"},
{name:"Turquoise",hex:"#40E0D0"},
{name:"Violet",hex:"#EE82EE"},
{name:"Wheat",hex:"#F5DEB3"},
{name:"WhiteSmoke",hex:"#F5F5F5"},
{name:"YellowGreen",hex:"#9ACD32"}
];

const search=document.getElementById("search");

function loadColors(list){

colorGrid.innerHTML="";

list.forEach(color=>{

const card=document.createElement("div");

card.className="colorItem fadeIn";

card.innerHTML=`

<div class="colorBox"
style="background:${color.hex}">
</div>

<div class="colorInfo">

<div class="colorName">
${color.name}
</div>

<div class="colorHex">
${color.hex}
</div>

</div>

`;

card.onclick=function(){

const rgb=hexToRgb(color.hex);

red.value=rgb.r;
green.value=rgb.g;
blue.value=rgb.b;

updateUI();

window.scrollTo({
top:0,
behavior:"smooth"
});

};

colorGrid.appendChild(card);

});

}

search.addEventListener("input",function(){

const text=this.value.toLowerCase();

const filtered=colors.filter(c=>

c.name.toLowerCase().includes(text) ||

c.hex.toLowerCase().includes(text)

);

loadColors(filtered);

});

updateUI();

loadColors(colors);

wheelPanel.style.display="none";

rgbPanel.style.display="block";

rgbBtn.classList.add("active");

wheelBtn.classList.remove("active");