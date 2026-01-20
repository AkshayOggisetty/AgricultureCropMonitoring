var ap = ee.FeatureCollection("FAO/GAUL/2015/level1")
  .filter(ee.Filter.eq('ADM1_NAME', 'Andhra Pradesh'));
var districts = ee.FeatureCollection("FAO/GAUL/2015/level2")
  .filterBounds(ap);

print(districts.aggregate_array('ADM2_NAME'));
var roi = ee.FeatureCollection("FAO/GAUL/2015/level2")
.filter(ee.Filter.eq('ADM2_NAME', 'Krishna'));
Map.centerObject(roi, 10);

var s2 = ee.ImageCollection("COPERNICUS/S2_SR")
  .filterBounds(roi)
  .filterDate('2023-06-01', '2023-10-31')
  .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 20));
  
function maskClouds(image) {
  var scl = image.select('SCL');
  var mask = scl.neq(3).and(scl.neq(8)).and(scl.neq(9)).and(scl.neq(10));
  return image.updateMask(mask);
}

s2 = s2.map(maskClouds);

function addNDVI(image) {
  var ndvi = image.normalizedDifference(['B8', 'B4']).rename('NDVI');
  return image.addBands(ndvi);
}

function addNDWI(image) {
  var ndwi = image.normalizedDifference(['B3', 'B8']).rename('NDWI');
  return image.addBands(ndwi);
}


s2 = s2.map(addNDVI).map(addNDWI);

var ts = s2.map(function(image) {
  var stats = image.select(['NDVI','NDWI']).reduceRegion({
    reducer: ee.Reducer.mean(),
    geometry: roi,
    scale: 10,
    maxPixels: 1e13
  });
  return ee.Feature(null, {
    'date': image.date().format('YYYY-MM-dd'),
    'NDVI': stats.get('NDVI'),
    'NDWI': stats.get('NDWI')
  });
});

Export.table.toDrive({
  collection: ts,
  description: 'NDVI_NDWI_TimeSeries',
  fileFormat: 'CSV'
});


