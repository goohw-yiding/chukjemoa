@echo off
cd /d C:\dev\chukjemoa
node fetch-valleys.js > C:\dev\_reports\_fv1221.log 2>&1
echo valleys %errorlevel% >> C:\dev\_reports\_fetch1221.done
node fetch-spots.js maple > C:\dev\_reports\_fm1221.log 2>&1
echo maple %errorlevel% >> C:\dev\_reports\_fetch1221.done
node fetch-spots.js flower > C:\dev\_reports\_ff1221.log 2>&1
echo flower %errorlevel% >> C:\dev\_reports\_fetch1221.done
node fetch-spots.js onsen > C:\dev\_reports\_fo1221.log 2>&1
echo onsen %errorlevel% >> C:\dev\_reports\_fetch1221.done
