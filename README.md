# Route Ribbon

Route Ribbon turns a GPX track into a printable elevation profile with distance, recorded ascent, and the highest recorded point. It runs entirely in your browser without dependencies or a backend.

## Run it

Download or clone the repository and open `index.html` in a modern browser. A fictional sample route loads immediately. Choose **Open a GPX file** to use your own GPS track, then choose **Print / Save PDF**.

The app reads GPX track segments with elevation in metres. It adds the distance within each recorded segment and leaves breaks in the chart where elevation data is missing. Recorded ascent is the sum of positive elevation changes between consecutive points with elevation, so noisy GPS readings can inflate the total.

To run the calculation tests with Node.js 20 or later:

```sh
node --test route.test.cjs
```
