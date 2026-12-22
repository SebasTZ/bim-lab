// Escena 3D del modelo auditado. Todo el modelo vive en un solo búfer de vértices y se dibuja
// en tres llamadas (opaco, translúcido y aristas), así que el tamaño del modelo casi no afecta la fluidez.
import {
  BufferAttribute,
  BufferGeometry,
  DirectionalLight,
  DoubleSide,
  HemisphereLight,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshLambertMaterial,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { ElementoVisor, Geometria } from "./tipos";

type RGB = [number, number, number];
/** three.js mezcla en espacio lineal; los colores de la web y del IFC vienen en sRGB. */
const lineal = (c: number) => c ** 2.2;
const PAPEL = [0.91, 0.88, 0.82].map(lineal) as RGB;
const ROJO = [0.8, 0.16, 0.1].map(lineal) as RGB; // #c7291a, el de la leyenda
const AZUL = [0.08, 0.42, 0.75].map(lineal) as RGB; // #1466b8
const FONDO = 0xfaf7f1;
/** BCF 2.1 solo admite entre 45 y 60 grados. */
const CAMPO = 50;

export interface VistaBcf {
  captura: string;
  camara: { posicion: number[]; direccion: number[]; arriba: number[]; campo: number };
}

export interface Filtros {
  nivel: string | null;
  soloObservados: boolean;
  ambientes: boolean;
  transparente: boolean; // Vuelve translúcido lo no observado, para ver dentro del edificio
}

export class Escena {
  private readonly render: WebGLRenderer;
  private readonly escena = new Scene();
  private readonly camara = new PerspectiveCamera(CAMPO, 1, 0.1, 1000);
  private readonly controles: OrbitControls;
  private readonly colores: Float32Array;
  private readonly coloresArista: Float32Array;
  private readonly solido: Mesh<BufferGeometry, MeshLambertMaterial>;
  private readonly translucido: Mesh<BufferGeometry, MeshLambertMaterial>;
  private readonly lineas: LineSegments<BufferGeometry, LineBasicMaterial>;
  private observados = new Set<string>();
  private seleccion: string | null = null;
  private filtros: Filtros = { nivel: null, soloObservados: false, ambientes: false, transparente: true };
  private visibles: ElementoVisor[] = [];
  private pendiente = 0;

  constructor(private readonly lienzo: HTMLCanvasElement, private readonly geo: Geometria) {
    this.render = new WebGLRenderer({ canvas: lienzo, antialias: true });
    this.render.setClearColor(FONDO);
    this.escena.add(new HemisphereLight(0xffffff, 0xb9b2a3, 2.4));
    const sol = new DirectionalLight(0xffffff, 1.4);
    sol.position.set(0.6, 1, 0.35);
    this.escena.add(sol);

    const compartidos = {
      position: new BufferAttribute(geo.posiciones, 3),
      normal: new BufferAttribute(geo.normales, 3),
      color: new BufferAttribute(new Float32Array(geo.colores.length), 4),
    };
    this.colores = compartidos.color.array as Float32Array;
    const crear = (material: MeshLambertMaterial) => {
      const g = new BufferGeometry();
      for (const [n, a] of Object.entries(compartidos)) g.setAttribute(n, a);
      g.setIndex(new BufferAttribute(new Uint32Array(geo.indices.length), 1));
      const malla = new Mesh(g, material);
      malla.frustumCulled = false;
      this.escena.add(malla);
      return malla;
    };
    const comun = { vertexColors: true, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 };
    this.solido = crear(new MeshLambertMaterial(comun));
    this.translucido = crear(new MeshLambertMaterial({ ...comun, transparent: true, depthWrite: false }));

    const g = new BufferGeometry();
    this.coloresArista = new Float32Array((geo.aristas.length / 3) * 4);
    g.setAttribute("position", new BufferAttribute(geo.aristas, 3));
    g.setAttribute("color", new BufferAttribute(this.coloresArista, 4));
    this.lineas = new LineSegments(g, new LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
    this.lineas.frustumCulled = false;
    this.escena.add(this.lineas);

    this.controles = new OrbitControls(this.camara, lienzo);
    this.controles.enableDamping = false;
    this.controles.addEventListener("change", () => this.pedirCuadro());
  }

  // ── Estado ────────────────────────────────────────────────────────

  pintar(observados: Set<string>, seleccion: string | null, filtros: Filtros) {
    this.observados = observados;
    this.seleccion = seleccion;
    this.filtros = filtros;
    this.actualizar();
    this.pedirCuadro();
  }

  private esVisible(e: ElementoVisor): boolean {
    if (e.guid === this.seleccion) return true;
    const observado = this.observados.has(e.guid);
    if (this.filtros.soloObservados && !observado) return false;
    if (this.filtros.nivel !== null && e.nivel !== this.filtros.nivel) return false;
    return !e.ambiente || observado || this.filtros.ambientes;
  }

  private actualizar() {
    const { colores, coloresArista, geo } = this;
    const solido = this.solido.geometry.index!;
    const translucido = this.translucido.geometry.index!;
    const hayObservados = this.observados.size > 0;
    let nS = 0;
    let nT = 0;
    this.visibles = [];
    coloresArista.fill(0);

    for (const e of geo.elementos) {
      if (!this.esVisible(e)) continue;
      this.visibles.push(e);
      const marca = e.guid === this.seleccion ? AZUL : this.observados.has(e.guid) ? ROJO : null;
      const tenue = !marca && hayObservados && this.filtros.transparente && !this.filtros.soloObservados;
      let transparente = tenue || e.ambiente;
      for (let v = e.vertices[0]; v < e.vertices[1]; v++) {
        const i = v * 4;
        const alfa = geo.colores[i + 3];
        for (let k = 0; k < 3; k++) colores[i + k] = marca ? marca[k] : PAPEL[k] * 0.55 + lineal(geo.colores[i + k]) * 0.45;
        colores[i + 3] = marca ? (e.ambiente ? 0.55 : 1) : tenue ? 0.13 : e.ambiente ? 0.3 : alfa;
        if (!marca && alfa < 0.99) transparente = true;
      }
      const tramo = geo.indices.subarray(...e.indices);
      if (transparente) {
        (translucido.array as Uint32Array).set(tramo, nT);
        nT += tramo.length;
      } else {
        (solido.array as Uint32Array).set(tramo, nS);
        nS += tramo.length;
      }
      for (let v = e.aristas[0]; v < e.aristas[1]; v++) {
        coloresArista.set([0.09, 0.13, 0.18, marca ? 0.9 : tenue ? 0.16 : 0.5], v * 4);
      }
    }
    this.solido.geometry.setDrawRange(0, nS);
    this.translucido.geometry.setDrawRange(0, nT);
    solido.needsUpdate = translucido.needsUpdate = true;
    this.solido.geometry.attributes.color.needsUpdate = true;
    this.lineas.geometry.attributes.color.needsUpdate = true;
  }

  // ── Cámara ────────────────────────────────────────────────────────

  /** Encuadra esos elementos o, sin argumentos, todo lo visible. */
  enfocar(guids?: Iterable<string>, direccion: RGB = [1, 0.8, 1.15]) {
    const pedidos = guids && new Set(guids);
    let elegidos = this.geo.elementos.filter((e) => pedidos?.has(e.guid));
    if (!elegidos.length) elegidos = this.visibles;
    if (!elegidos.length) return;

    const min = new Vector3(Infinity, Infinity, Infinity);
    const max = new Vector3(-Infinity, -Infinity, -Infinity);
    for (const { caja } of elegidos) {
      min.min(new Vector3(caja[0], caja[1], caja[2]));
      max.max(new Vector3(caja[3], caja[4], caja[5]));
    }
    const centro = min.clone().add(max).multiplyScalar(0.5);
    // Un elemento pequeño se ve con algo de contexto alrededor
    const medio = max.clone().sub(min).multiplyScalar(0.5).max(new Vector3().setScalar(pedidos ? 1.4 : 0.2));

    // Distancia mínima para que las ocho esquinas de la caja entren en el cuadro
    const haciaCamara = new Vector3(...direccion).normalize();
    const derecha = new Vector3(0, 1, 0).cross(haciaCamara).normalize();
    const arriba = haciaCamara.clone().cross(derecha);
    const tangente = Math.tan((CAMPO * Math.PI) / 360);
    let distancia = 0;
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
      const esquina = new Vector3(x, y, z).multiply(medio);
      const lado = Math.max(Math.abs(esquina.dot(derecha)) / (tangente * this.camara.aspect), Math.abs(esquina.dot(arriba)) / tangente);
      distancia = Math.max(distancia, lado * 1.12 + esquina.dot(haciaCamara));
    }
    this.camara.position.copy(centro).add(haciaCamara.multiplyScalar(distancia));
    this.camara.near = Math.max(distancia / 500, 0.02);
    this.camara.far = distancia * 60;
    this.camara.updateProjectionMatrix();
    this.controles.target.copy(centro);
    this.controles.update();
    this.pedirCuadro();
  }

  desdeArriba() {
    this.enfocar(undefined, [0, 1, 0.0001]);
  }

  acercar(factor: number) {
    this.camara.position.sub(this.controles.target).multiplyScalar(factor).add(this.controles.target);
    this.controles.update();
    this.pedirCuadro();
  }

  girar(grados: number) {
    this.camara.position.sub(this.controles.target).applyAxisAngle(new Vector3(0, 1, 0), (grados * Math.PI) / 180).add(this.controles.target);
    this.controles.update();
    this.pedirCuadro();
  }

  // ── Selección ─────────────────────────────────────────────────────

  /** Elemento bajo el puntero. `x` e `y` en píxeles del lienzo. */
  elementoEn(x: number, y: number): ElementoVisor | null {
    const { clientWidth: ancho, clientHeight: alto } = this.lienzo;
    const rayo = new Raycaster();
    rayo.setFromCamera(new Vector2((x / ancho) * 2 - 1, 1 - (y / alto) * 2), this.camara);
    // Un elemento observado gana aunque esté detrás de uno translúcido
    for (const malla of [this.solido, this.translucido]) {
      const golpe = rayo.intersectObject(malla)[0];
      if (golpe?.face) return this.duenoDe(golpe.face.a);
    }
    return null;
  }

  private duenoDe(vertice: number): ElementoVisor | null {
    const { elementos } = this.geo;
    let a = 0;
    let b = elementos.length - 1;
    while (a <= b) {
      const m = (a + b) >> 1;
      if (vertice < elementos[m].vertices[0]) b = m - 1;
      else if (vertice >= elementos[m].vertices[1]) a = m + 1;
      else return elementos[m];
    }
    return null;
  }

  // ── Dibujo ────────────────────────────────────────────────────────

  ajustar(ancho: number, alto: number, densidad = Math.min(window.devicePixelRatio, 2)) {
    this.render.setPixelRatio(densidad);
    this.render.setSize(ancho, alto, false);
    this.camara.aspect = ancho / alto;
    this.camara.updateProjectionMatrix();
    this.pedirCuadro();
  }

  /** Solo se dibuja cuando algo cambia: un visor quieto no gasta batería. */
  private pedirCuadro() {
    this.pendiente ||= requestAnimationFrame(() => {
      this.pendiente = 0;
      this.render.render(this.escena, this.camara);
    });
  }

  /** Imagen y cámara de un grupo de elementos, en las coordenadas que usa BCF (Z hacia arriba, metros). */
  vistaBcf(guids: string[]): VistaBcf {
    this.pintar(new Set(guids), null, { nivel: null, soloObservados: false, ambientes: false, transparente: true });
    this.enfocar(guids);
    this.render.render(this.escena, this.camara);
    const aIfc = (v: Vector3) => [v.x, -v.z, v.y];
    const [ox, oy, oz] = this.geo.origen;
    const direccion = this.camara.getWorldDirection(new Vector3());
    return {
      captura: this.lienzo.toDataURL("image/png").split(",")[1],
      camara: {
        posicion: aIfc(this.camara.position.clone().add(new Vector3(ox, oy, oz))),
        direccion: aIfc(direccion),
        arriba: aIfc(new Vector3(0, 1, 0).applyQuaternion(this.camara.quaternion)),
        campo: CAMPO,
      },
    };
  }

  cerrar() {
    cancelAnimationFrame(this.pendiente);
    this.controles.dispose();
    for (const o of [this.solido, this.translucido, this.lineas]) {
      o.geometry.dispose();
      o.material.dispose();
    }
    this.render.dispose();
    this.render.forceContextLoss();
  }
}
