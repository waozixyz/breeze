$ErrorActionPreference = 'Stop'
$version = (ConvertFrom-StringData (Get-Content android/version.properties -Raw)).versionName
$out = "$PWD\dist"
$publish = "$env:RUNNER_TEMP\publish"
New-Item -Type Directory -Path $out
python -m pip install Pillow
python -c "from PIL import Image; Image.open('assets/icon.png').save('release/windows/inbe.ico')"
dotnet publish release/windows/InnerBreeze.csproj -c Release -o $publish -p:Version=$version
if ($LASTEXITCODE) { exit $LASTEXITCODE }
Expand-Archive web/inbe-web.zip "$publish\web"
Compress-Archive "$publish\*" "$out\inbe-windows.zip"
& "${env:ProgramFiles(x86)}\NSIS\makensis.exe" "/DVERSION=$version" "/DPUBLISH=$publish" "/DOUT=$out\inbe-windows-setup-$version.exe" release/windows/setup.nsi
if ($LASTEXITCODE) { exit $LASTEXITCODE }
