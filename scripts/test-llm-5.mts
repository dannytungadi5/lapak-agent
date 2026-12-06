import { generatePack } from "../src/generator.js";
import { generatePackSmart } from "../src/llm.js";
import { readFileSync, writeFileSync } from "fs";
const env = { GEMINI_API_KEY: readFileSync("/tmp/gk2","utf8") };
const reqs = [
 {businessName:"Bakso Pak Haji",category:"makanan",mainProduct:"bakso urat",city:"Surabaya",tone:"ramah",menuItems:["bakso urat","bakso telur","mie ayam"],priceNote:"mulai Rp15.000",orderChannel:"WhatsApp"},
 {businessName:"Kopi Sore",category:"minuman",mainProduct:"es kopi susu gula aren",city:"Surabaya",tone:"santai",promo:"beli 2 gratis 1 hari Jumat"},
 {businessName:"Dapur Mama Rini",category:"makanan",mainProduct:"nasi kuning dan kue basah",city:"Surabaya",tone:"semangat",menuItems:["nasi kuning","barongko","kue lapis"],halal:true,openingHours:"06.00-14.00"},
 {businessName:"Geprek Bang Ali",category:"makanan",mainProduct:"ayam geprek level pedas",city:"Malang",tone:"semangat",signatureDish:"geprek keju",priceNote:"Rp18.000"},
 {businessName:"Soto Mama Nur",category:"makanan",mainProduct:"soto ayam",city:"Surabaya",tone:"ramah",menuItems:["soto ayam","nasi putih","perkedel"],orderChannel:"WhatsApp"},
 {businessName:"Kue Bu Dewi",category:"makanan",mainProduct:"kue kering lebaran",city:"Malang",tone:"elegan",signatureDish:"nastar selai nanas"},
 {businessName:"Es Pisang Ijo Daeng",category:"makanan",mainProduct:"es pisang ijo",city:"Surabaya",tone:"elegan"},
];
const out:any[]=[];
for (const r of reqs){ const why:string[]=[]; const p = await generatePackSmart(r as any, env, generatePack, (m)=>why.push(m)); out.push({biz:r.businessName,engine:p.engine,why,days:p.days.map(d=>d.caption)}); }
writeFileSync("/tmp/t5.json",JSON.stringify(out,null,1)); console.log(out.map(o=>o.biz+": "+o.engine+" | "+o.why.join("; ")).join("\n"));
