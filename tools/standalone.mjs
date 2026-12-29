import {readFileSync,writeFileSync} from 'node:fs'
// 生成可双击运行的离线网页版，资源全部内嵌。
const read=name=>readFileSync('dist/'+name,'utf8')
const js=read('range.js').replace(/(rock_ground_02|concrete|sky)\.webp/g, name=>'data:image/webp;base64,'+readFileSync('dist/'+name,'base64'))
const html=read('index.html')
  .replace(/<link rel="stylesheet" href="([\w.]+)(?:\?v=\d+)?">/g,(_,file)=>'<style>'+read(file)+'</style>')
  .replace(/<script defer src="range.js(?:\?v=\d+)?"><\/script>/,()=>'<script>/*'+read('three-license.txt')+'*/\n'+js+'<\/script>')
writeFileSync(process.argv[2]||'../ValleyRange.html',html)
