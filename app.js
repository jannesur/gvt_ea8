// WEBGL VORBEREITEN

const canvas = document.getElementById("canvas");
const gl = canvas.getContext("webgl");

if (!gl) {
    document.getElementById("lightInfo").textContent =
        "WebGL wird nicht unterstützt.";

    throw new Error("WebGL wird nicht unterstützt.");
}

gl.clearColor(0.97, 0.98, 1.0, 1.0);
gl.enable(gl.DEPTH_TEST);


// VERTEX-SHADER

const vertexShaderSource = `
    attribute vec3 position;
    attribute vec3 normal;

    uniform mat4 modelMatrix;
    uniform mat4 viewMatrix;
    uniform mat4 projectionMatrix;

    varying vec3 vPosition;
    varying vec3 vNormal;

    void main() {
        // Position im Weltkoordinatensystem
        vec4 worldPosition =
            modelMatrix * vec4(position, 1.0);

        vPosition = worldPosition.xyz;

        // Normalen in Weltkoordinaten
        vNormal = mat3(modelMatrix) * normal;

        gl_Position = projectionMatrix
                    * viewMatrix
                    * worldPosition;
    }
`;


// FRAGMENT-SHADER

const fragmentShaderSource = `
    precision mediump float;

    varying vec3 vPosition;
    varying vec3 vNormal;

    // Materialeigenschaften nach Kapitel 14 BEL

    struct PhongMaterial {
        vec3 ka;
        vec3 kd;
        vec3 ks;
        float ke;
    };

    uniform PhongMaterial material;

    uniform vec3 ambientLight;
    uniform vec3 cameraPosition;

    uniform vec3 lightPosition1;
    uniform vec3 lightPosition2;

    uniform vec3 lightColor1;
    uniform vec3 lightColor2;

    uniform bool toonEnabled;
    uniform bool lightMarker;

    void main() {

        // Lichtmarkierungen sollen selbst leuchten

        if (lightMarker) {
            gl_FragColor = vec4(material.kd, 1.0);
            return;
        }

        // Oberflächennormale normieren

        vec3 n = normalize(vNormal);

        // Richtungen zu den Lichtquellen

        vec3 l1 = normalize(lightPosition1 - vPosition);
        vec3 l2 = normalize(lightPosition2 - vPosition);

        // Diffuse Beleuchtung nach Lambert

        float diffuse1 = max(dot(n, l1), 0.0);
        float diffuse2 = max(dot(n, l2), 0.0);

        // Richtung zum Betrachter

        vec3 v = normalize(cameraPosition - vPosition);

        // Reflexionsrichtungen

        vec3 r1 = reflect(-l1, n);
        vec3 r2 = reflect(-l2, n);

        // Spekulare Glanzpunkte

        float specular1 = 0.0;
        float specular2 = 0.0;

        if (diffuse1 > 0.0) {
            specular1 = pow(
                max(dot(r1, v), 0.0),
                material.ke
            );
        }

        if (diffuse2 > 0.0) {
            specular2 = pow(
                max(dot(r2, v), 0.0),
                material.ke
            );
        }

        // Ambientes Licht

        vec3 ambient = material.ka * ambientLight;

        // Diffuses Licht

        vec3 diffuseColor = material.kd * (
            lightColor1 * diffuse1 +
            lightColor2 * diffuse2
        );

        // Spekulares Licht

        vec3 specularColor = material.ks * (
            lightColor1 * specular1 +
            lightColor2 * specular2
        );

        vec3 finalColor;

        if (toonEnabled) {

            // TOON-SHADING

            float brightness =
                diffuse1 * 0.5 +
                diffuse2 * 0.5;

            float level;

            // Helligkeit in vier Stufen einteilen

            if (brightness > 0.75) {
                level = 1.0;

            } else if (brightness > 0.45) {
                level = 0.75;

            } else if (brightness > 0.20) {
                level = 0.50;

            } else {
                level = 0.25;
            }

            // Grundfarbe bleibt erhalten

            finalColor = material.kd * level;

        } else {

            // NORMALE PHONG-BELEUCHTUNG

            finalColor =
                ambient +
                diffuseColor +
                specularColor;
        }

        gl_FragColor = vec4(
            clamp(finalColor, 0.0, 1.0),
            1.0
        );
    }
`;


// SHADER ERSTELLEN

function createShader(type, source) {

    const shader = gl.createShader(type);

    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(shader));
    }

    return shader;
}


// SHADER-PROGRAMM ERSTELLEN

const program = gl.createProgram();

gl.attachShader(
    program,
    createShader(gl.VERTEX_SHADER, vertexShaderSource)
);

gl.attachShader(
    program,
    createShader(gl.FRAGMENT_SHADER, fragmentShaderSource)
);

gl.linkProgram(program);

if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program));
}

gl.useProgram(program);


// SHADER-VARIABLEN

const positionLocation = gl.getAttribLocation(
    program, "position"
);

const normalLocation = gl.getAttribLocation(
    program, "normal"
);

const modelLocation = gl.getUniformLocation(
    program, "modelMatrix"
);

const viewLocation = gl.getUniformLocation(
    program, "viewMatrix"
);

const projectionLocation = gl.getUniformLocation(
    program, "projectionMatrix"
);


// MATERIAL-VARIABLEN

const kaLocation = gl.getUniformLocation(
    program, "material.ka"
);

const kdLocation = gl.getUniformLocation(
    program, "material.kd"
);

const ksLocation = gl.getUniformLocation(
    program, "material.ks"
);

const keLocation = gl.getUniformLocation(
    program, "material.ke"
);

const ambientLocation = gl.getUniformLocation(
    program, "ambientLight"
);

const cameraLocation = gl.getUniformLocation(
    program, "cameraPosition"
);


// LICHT-VARIABLEN

const light1Location = gl.getUniformLocation(
    program, "lightPosition1"
);

const light2Location = gl.getUniformLocation(
    program, "lightPosition2"
);

const lightColor1Location = gl.getUniformLocation(
    program, "lightColor1"
);

const lightColor2Location = gl.getUniformLocation(
    program, "lightColor2"
);


// TOON-SHADING UND LICHTMARKIERUNGEN

const toonLocation = gl.getUniformLocation(
    program, "toonEnabled"
);

const markerLocation = gl.getUniformLocation(
    program, "lightMarker"
);


// EINHEITSMATRIX

function identityMatrix() {

    return new Float32Array([
        1, 0, 0, 0,
        0, 1, 0, 0,
        0, 0, 1, 0,
        0, 0, 0, 1
    ]);
}


// MODELL VERSCHIEBEN

function translationMatrix(x, y, z) {

    const matrix = identityMatrix();

    matrix[12] = x;
    matrix[13] = y;
    matrix[14] = z;

    return matrix;
}


// VEKTOR NORMIEREN

function normalize(v) {

    const length = Math.hypot(
        v[0],
        v[1],
        v[2]
    );

    return [
        v[0] / length,
        v[1] / length,
        v[2] / length
    ];
}


// KREUZPRODUKT

function cross(a, b) {

    return [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0]
    ];
}


// SKALARPRODUKT

function dot(a, b) {

    return a[0] * b[0]
        + a[1] * b[1]
        + a[2] * b[2];
}


// KAMERA

function lookAt(eye, center, up) {

    const z = normalize([
        eye[0] - center[0],
        eye[1] - center[1],
        eye[2] - center[2]
    ]);

    const x = normalize(cross(up, z));
    const y = cross(z, x);

    return new Float32Array([
        x[0], y[0], z[0], 0,
        x[1], y[1], z[1], 0,
        x[2], y[2], z[2], 0,
        -dot(x, eye),
        -dot(y, eye),
        -dot(z, eye),
        1
    ]);
}


// PERSPEKTIVE

function perspective(fov, aspect, near, far) {

    const f = 1 / Math.tan(fov / 2);

    return new Float32Array([
        f / aspect, 0, 0, 0,
        0, f, 0, 0,
        0, 0, (far + near) / (near - far), -1,
        0, 0, 2 * far * near / (near - far), 0
    ]);
}


// BUFFER ERSTELLEN

function createBuffer(data) {

    const buffer = gl.createBuffer();

    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);

    gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array(data),
        gl.STATIC_DRAW
    );

    return buffer;
}


// PHONG-MATERIAL ERSTELLEN

function createPhongMaterial(
    kd,
    ka = [0.3, 0.3, 0.3],
    ks = [0.8, 0.8, 0.8],
    ke = 10.0
) {

    return {
        ka: ka, // Ambiente Reflexion
        kd: kd, // Diffuse Reflexion
        ks: ks, // Spekulare Reflexion
        ke: ke  // Glanzexponent
    };
}


// MODELL ERSTELLEN

function createModel(positions, normals, material, x, y, z) {

    return {
        positionBuffer: createBuffer(positions),
        normalBuffer: createBuffer(normals),
        count: positions.length / 3,
        material: material,
        x: x,
        y: y,
        z: z
    };
}


// DREIECK SPEICHERN

function addTriangle(
    positions,
    normals,
    a, b, c,
    na, nb, nc
) {

    const points = [a, b, c];
    const normalPoints = [na, nb, nc];

    for (let i = 0; i < 3; i++) {

        positions.push(
            points[i][0],
            points[i][1],
            points[i][2]
        );

        normals.push(
            normalPoints[i][0],
            normalPoints[i][1],
            normalPoints[i][2]
        );
    }
}


// KUGELPUNKT BERECHNEN

function spherePoint(u, v, radius) {

    return [
        radius * Math.sin(v) * Math.cos(u),
        radius * Math.cos(v),
        radius * Math.sin(v) * Math.sin(u)
    ];
}


// KUGEL ERSTELLEN

function createSphere(radius, material, x, y, z) {

    const positions = [];
    const normals = [];

    const segmentsU = 32;
    const segmentsV = 20;

    for (let i = 0; i < segmentsU; i++) {

        const u1 = i / segmentsU * 2 * Math.PI;
        const u2 = (i + 1) / segmentsU * 2 * Math.PI;

        for (let j = 0; j < segmentsV; j++) {

            const v1 = j / segmentsV * Math.PI;
            const v2 = (j + 1) / segmentsV * Math.PI;

            // Punkte der Kugel

            const a = spherePoint(u1, v1, radius);
            const b = spherePoint(u2, v1, radius);
            const c = spherePoint(u1, v2, radius);
            const d = spherePoint(u2, v2, radius);

            // Normalen der Kugel

            const na = normalize(a);
            const nb = normalize(b);
            const nc = normalize(c);
            const nd = normalize(d);

            // Erstes Dreieck

            addTriangle(
                positions,
                normals,
                a, b, c,
                na, nb, nc
            );

            // Zweites Dreieck

            addTriangle(
                positions,
                normals,
                b, d, c,
                nb, nd, nc
            );
        }
    }

    return createModel(
        positions,
        normals,
        material,
        x, y, z
    );
}


// TORUSPUNKT BERECHNEN

function torusPoint(u, v) {

    const radius = 0.65;
    const rohr = 0.25;

    const abstand = radius + rohr * Math.cos(v);

    return [
        abstand * Math.cos(u),
        abstand * Math.sin(u),
        rohr * Math.sin(v)
    ];
}


// NORMALE DES TORUS

function torusNormal(u, v) {

    return [
        Math.cos(u) * Math.cos(v),
        Math.sin(u) * Math.cos(v),
        Math.sin(v)
    ];
}


// TORUS ERSTELLEN

function createTorus() {

    const positions = [];
    const normals = [];

    const segmentsU = 48;
    const segmentsV = 20;

    for (let i = 0; i < segmentsU; i++) {

        const u1 = i / segmentsU * 2 * Math.PI;
        const u2 = (i + 1) / segmentsU * 2 * Math.PI;

        for (let j = 0; j < segmentsV; j++) {

            const v1 = j / segmentsV * 2 * Math.PI;
            const v2 = (j + 1) / segmentsV * 2 * Math.PI;

            // Punkte des Torus

            const a = torusPoint(u1, v1);
            const b = torusPoint(u2, v1);
            const c = torusPoint(u1, v2);
            const d = torusPoint(u2, v2);

            // Normalen des Torus

            const na = torusNormal(u1, v1);
            const nb = torusNormal(u2, v1);
            const nc = torusNormal(u1, v2);
            const nd = torusNormal(u2, v2);

            // Erstes Dreieck

            addTriangle(
                positions,
                normals,
                a, b, c,
                na, nb, nc
            );

            // Zweites Dreieck

            addTriangle(
                positions,
                normals,
                b, d, c,
                nb, nd, nc
            );
        }
    }

    // Roter, senkrechter Torus

    return createModel(
        positions,
        normals,
        createPhongMaterial([1.0, 0.0, 0.0]),
        0, 0.90, 0
    );
}


// EBENE ERSTELLEN

function createPlane() {

    const positions = [];
    const normals = [];

    const a = [-3, 0, -3];
    const b = [3, 0, -3];
    const c = [-3, 0, 3];
    const d = [3, 0, 3];

    // Die Normale zeigt nach oben

    const n = [0, 1, 0];

    addTriangle(
        positions,
        normals,
        a, c, b,
        n, n, n
    );

    addTriangle(
        positions,
        normals,
        b, c, d,
        n, n, n
    );

    // Hellgraue Ebene ohne spekularen Anteil

    return createModel(
        positions,
        normals,

        createPhongMaterial(
            [0.5, 0.5, 0.5],
            [1.0, 1.0, 1.0],
            [0.0, 0.0, 0.0]
        ),

        0, 0, 0
    );
}


// SZENE ERSTELLEN
// Farbige Materialien entsprechend BEL-3

const models = [

    // Hellgraue Ebene

    createPlane(),

    // Grüne Kugel links

    createSphere(
        0.50,
        createPhongMaterial([0.0, 1.0, 0.0]),
        -1.45, 0.50, 0
    ),

    // Blaue Kugel rechts

    createSphere(
        0.50,
        createPhongMaterial([0.0, 0.0, 1.0]),
        1.45, 0.50, 0
    ),

    // Roter Torus

    createTorus()
];


// LICHTMARKIERUNGEN

const lightMarker1 = createSphere(
    0.10,
    createPhongMaterial([1.0, 0.85, 0.1]),
    0, 0, 0
);

const lightMarker2 = createSphere(
    0.10,
    createPhongMaterial([0.25, 0.65, 1.0]),
    0, 0, 0
);


// LICHTEINSTELLUNGEN

let lightAngle = Math.PI / 4;

let toonEnabled = false;

const lightRadius = 3.2;
const lightHeight = 2.0;


// LICHTPOSITIONEN BERECHNEN

function getLightPositions() {

    // Erste Lichtquelle

    const light1 = [
        lightRadius * Math.cos(lightAngle),
        lightHeight,
        lightRadius * Math.sin(lightAngle)
    ];

    // Zweite Lichtquelle liegt gegenüber

    const light2 = [
        lightRadius * Math.cos(lightAngle + Math.PI),
        lightHeight,
        lightRadius * Math.sin(lightAngle + Math.PI)
    ];

    return [light1, light2];
}


// EIN MODELL ZEICHNEN

function drawModel(model, isMarker) {

    // Modellmatrix

    const matrix = translationMatrix(
        model.x,
        model.y,
        model.z
    );

    gl.uniformMatrix4fv(
        modelLocation,
        false,
        matrix
    );


    // MATERIAL AN DEN SHADER ÜBERGEBEN

    gl.uniform3fv(
        kaLocation,
        model.material.ka
    );

    gl.uniform3fv(
        kdLocation,
        model.material.kd
    );

    gl.uniform3fv(
        ksLocation,
        model.material.ks
    );

    gl.uniform1f(
        keLocation,
        model.material.ke
    );

    gl.uniform1i(
        markerLocation,
        isMarker ? 1 : 0
    );


    // POSITIONEN

    gl.bindBuffer(
        gl.ARRAY_BUFFER,
        model.positionBuffer
    );

    gl.vertexAttribPointer(
        positionLocation,
        3,
        gl.FLOAT,
        false,
        0,
        0
    );

    gl.enableVertexAttribArray(positionLocation);


    // NORMALEN

    gl.bindBuffer(
        gl.ARRAY_BUFFER,
        model.normalBuffer
    );

    gl.vertexAttribPointer(
        normalLocation,
        3,
        gl.FLOAT,
        false,
        0,
        0
    );

    gl.enableVertexAttribArray(normalLocation);


    // DREIECKE ZEICHNEN

    gl.drawArrays(
        gl.TRIANGLES,
        0,
        model.count
    );
}


// SZENE ZEICHNEN

function draw() {

    gl.viewport(
        0,
        0,
        canvas.width,
        canvas.height
    );

    gl.clear(
        gl.COLOR_BUFFER_BIT |
        gl.DEPTH_BUFFER_BIT
    );


    // FESTE KAMERA

    const cameraPosition = [2.8, 3.0, 9.0];

    const view = lookAt(
        cameraPosition,
        [0, 0.8, 0],
        [0, 1, 0]
    );

    const projection = perspective(
        Math.PI / 4,
        canvas.width / canvas.height,
        0.1,
        100
    );

    gl.uniformMatrix4fv(
        viewLocation,
        false,
        view
    );

    gl.uniformMatrix4fv(
        projectionLocation,
        false,
        projection
    );


    // KAMERAPOSITION UND UMGEBUNGSLICHT

    gl.uniform3fv(
        cameraLocation,
        cameraPosition
    );

    gl.uniform3fv(
        ambientLocation,
        [0.5, 0.5, 0.5]
    );


    // LICHTPOSITIONEN

    const lights = getLightPositions();

    const light1 = lights[0];
    const light2 = lights[1];

    gl.uniform3fv(light1Location, light1);
    gl.uniform3fv(light2Location, light2);


    // ZWEI WEISSE LICHTQUELLEN

    gl.uniform3fv(
        lightColor1Location,
        [1.0, 1.0, 1.0]
    );

    gl.uniform3fv(
        lightColor2Location,
        [1.0, 1.0, 1.0]
    );


    // TOON-SHADING

    gl.uniform1i(
        toonLocation,
        toonEnabled ? 1 : 0
    );


    // SZENENOBJEKTE ZEICHNEN

    for (const model of models) {
        drawModel(model, false);
    }


    // LICHTPOSITIONEN SICHTBAR MACHEN

    lightMarker1.x = light1[0];
    lightMarker1.y = light1[1];
    lightMarker1.z = light1[2];

    lightMarker2.x = light2[0];
    lightMarker2.y = light2[1];
    lightMarker2.z = light2[2];

    drawModel(lightMarker1, true);
    drawModel(lightMarker2, true);


    // INFORMATIONEN AKTUALISIEREN

    document.getElementById("toonInfo").textContent =
        "Toon-Shading: " +
        (toonEnabled ? "Ein" : "Aus");

    document.getElementById("lightInfo").textContent =
        "Lichtwinkel: " +
        (Math.round(lightAngle * 180 / Math.PI) % 360) +
        "°";
}


// LICHTER SCHRITTWEISE BEWEGEN

function moveLights() {

    // 15 Grad pro Tastendruck

    lightAngle =
        (lightAngle + Math.PI / 12) % (2 * Math.PI);

    draw();
}


// TOON-SHADING UMSCHALTEN

function toggleToon() {

    toonEnabled = !toonEnabled;

    draw();
}


// TASTATURSTEUERUNG

window.addEventListener("keydown", function(event) {

    if (event.repeat) {
        return;
    }

    const key = event.key.toLowerCase();

    if (key === "l") {

        event.preventDefault();

        moveLights();
    }

    if (key === "t") {

        event.preventDefault();

        toggleToon();
    }
});


// ANWENDUNG STARTEN

draw();