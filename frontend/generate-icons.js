const sharp = require('sharp')
const fs = require('fs')
const path = require('path')

const svgPath = path.join(__dirname, 'public/icons.svg')
const outputDir = path.join(__dirname, 'public/icons')

if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true })
}

const sizes = [72, 96, 128, 144, 152, 192, 384, 512]

async function generateIcons() {
  const svgBuffer = fs.readFileSync(svgPath)

  for (const size of sizes) {
    const outputPath = path.join(outputDir, `icon-${size}x${size}.png`)
    await sharp(svgBuffer)
      .resize(size, size)
      .png()
      .toFile(outputPath)
    console.log(`Generated ${outputPath}`)
  }
}

generateIcons().catch(console.error)