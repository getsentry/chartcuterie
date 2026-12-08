'use strict';
// Exercises the full rendering path: canvas init, font loading, echarts render, PNG output.
// Runs as a build-time check in the Docker runtime stage — any missing .so or font files
// will cause this to throw and fail the build.
//
// The expected hash pins the exact pixel output. If it changes, update it by running:
//   docker build -t chartcuterie:local . && \
//   docker run --rm chartcuterie:local node -e "
//     const crypto = require('crypto');
//     const {renderSync} = require('./lib/render');
//     const r = renderSync({key:'smoke',height:100,width:100,getOption:()=>({
//       xAxis:{type:'category'},yAxis:{type:'value'},series:[{type:'line',data:[1,2,3]}]
//     })},[]);
//     console.log(crypto.createHash('sha256').update(r.buffer).digest('hex'));
//     r.dispose();
//   "
const crypto = require('crypto');
const {renderSync} = require('./lib/render');
const {createCanvas} = require('canvas');

// Test 1: Render a simple chart with a line series

const result = renderSync(
  {
    key: 'smoke',
    height: 100,
    width: 100,
    getOption: () => ({
      xAxis: {type: 'category'},
      yAxis: {type: 'value'},
      series: [{type: 'line', data: [1, 2, 3]}],
    }),
  },
  []
);

const {buffer} = result;

result.dispose();

// Test 2: Check the expected SHA256 hash of the rendered chart

const EXPECTED_SHA256 =
  '7f9c9aac774389a04548e6c3a98afbf6b31be4f03fdc703933ae4da669180371';

const actual = crypto.createHash('sha256').update(buffer).digest('hex');

if (actual !== EXPECTED_SHA256) {
  throw new Error(
    `smoke test failed: output hash ${actual} !== expected ${EXPECTED_SHA256}`
  );
}

// Test 3: Check that the Rubik font is registered

function measureTextWidth(font, text) {
  const context = createCanvas(1, 1).getContext('2d');

  context.font = font;

  return context.measureText(text).width;
}

if (measureTextWidth('20px Rubik', 'iiii') >= measureTextWidth('20px Rubik', 'MMMM')) {
  throw new Error('smoke test failed: Rubik draws every character at the same width');
}

if (
  measureTextWidth('20px Rubik', 'MMMM') === measureTextWidth('20px sans-serif', 'MMMM')
) {
  throw new Error('smoke test failed: Rubik fell back to sans-serif');
}
