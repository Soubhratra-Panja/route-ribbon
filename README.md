# Route Ribbon

[**Open the elevation profiler →**](https://soubhratra-panja.github.io/route-ribbon/)

[![Open the elevation profiler](interface.jpg)](https://soubhratra-panja.github.io/route-ribbon/)

Route Ribbon turns a GPX track into a printable elevation profile with distance, recorded ascent, and the highest recorded point. It runs entirely in your browser without dependencies or a backend.

## Run it

Download or clone the repository and open `index.html` in a modern browser. A fictional sample route loads immediately. Choose **Open a GPX file** to use your own GPS track, then choose **Print / Save PDF**.

The app reads GPX track segments with elevation in metres. It adds the distance within each recorded segment and leaves breaks in the chart where elevation data is missing. Recorded ascent is the sum of positive elevation changes between consecutive points with elevation, so noisy GPS readings can inflate the total.

The rust-colored highlight marks the **steepest 500 metres** by net elevation gain, with the start, end and average grade printed below the chart. The search slides a fixed half-kilometre window along every continuous section. It interpolates between readings, checks both ends of the window against each track point, and skips breaks. A downhill-only track or a track without a long enough section has no highlight.

Run the calculation tests with Node.js 20 or later.

```sh
node --test route.test.cjs
```
