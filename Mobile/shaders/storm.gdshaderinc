// All colour values here are display referred for the compatibility renderer.
vec3 cloud(vec3 ray) {
 float t=smoothstep(-.045,.695,ray.y+.007);
 return mix(vec3(.407,.44,.47),vec3(.799,.834,.879),pow(t,.73));
}
float extinction(float r, float h) {
 return exp(-.027*r-.00068*r*r-.005*max(h-5.,0.));
}
