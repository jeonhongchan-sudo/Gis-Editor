/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import proj4 from 'proj4';
import { CoordinateSystem } from '../types/cad';

export const COORDINATE_SYSTEMS: Record<string, CoordinateSystem> = {
  'EPSG:5186': {
    code: 'EPSG:5186',
    name: 'Korea 2000 / 중부원점 (GRS80 2010)',
    description: '서울, 경기, 충청, 전북 등 중부지역 토목/GIS 표준 (X=200,000 / Y=600,000)',
    proj4Def: '+proj=tmerc +lat_0=38 +lon_0=127 +k=1 +x_0=200000 +y_0=600000 +ellps=GRS80 +units=m +no_defs',
    wktPrj: 'PROJCS["Korea 2000 / Central Belt 2010",GEOGCS["Korea 2000",DATUM["Geocentric_datum_of_Korea",SPHEROID["GRS 1980",6378137,298.257222101]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433]],PROJECTION["Transverse_Mercator"],PARAMETER["latitude_of_origin",38],PARAMETER["central_meridian",127],PARAMETER["scale_factor",1],PARAMETER["false_easting",200000],PARAMETER["false_northing",600000],UNIT["metre",1]]',
    isTM: true
  },
  'EPSG:5187': {
    code: 'EPSG:5187',
    name: 'Korea 2000 / 동부원점 (GRS80 2010)',
    description: '강원 동해안, 경북, 경남, 대구, 부산, 울산 등 동부지역 (X=200,000 / Y=600,000)',
    proj4Def: '+proj=tmerc +lat_0=38 +lon_0=129 +k=1 +x_0=200000 +y_0=600000 +ellps=GRS80 +units=m +no_defs',
    wktPrj: 'PROJCS["Korea 2000 / East Belt 2010",GEOGCS["Korea 2000",DATUM["Geocentric_datum_of_Korea",SPHEROID["GRS 1980",6378137,298.257222101]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433]],PROJECTION["Transverse_Mercator"],PARAMETER["latitude_of_origin",38],PARAMETER["central_meridian",129],PARAMETER["scale_factor",1],PARAMETER["false_easting",200000],PARAMETER["false_northing",600000],UNIT["metre",1]]',
    isTM: true
  },
  'EPSG:5185': {
    code: 'EPSG:5185',
    name: 'Korea 2000 / 서부원점 (GRS80 2010)',
    description: '백령도, 서해안 도서지역 (X=200,000 / Y=600,000)',
    proj4Def: '+proj=tmerc +lat_0=38 +lon_0=125 +k=1 +x_0=200000 +y_0=600000 +ellps=GRS80 +units=m +no_defs',
    wktPrj: 'PROJCS["Korea 2000 / West Belt 2010",GEOGCS["Korea 2000",DATUM["Geocentric_datum_of_Korea",SPHEROID["GRS 1980",6378137,298.257222101]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433]],PROJECTION["Transverse_Mercator"],PARAMETER["latitude_of_origin",38],PARAMETER["central_meridian",125],PARAMETER["scale_factor",1],PARAMETER["false_easting",200000],PARAMETER["false_northing",600000],UNIT["metre",1]]',
    isTM: true
  },
  'EPSG:5188': {
    code: 'EPSG:5188',
    name: 'Korea 2000 / 동해원점 (GRS80 2010)',
    description: '울릉도, 독도 등 동해 도서지역 (X=200,000 / Y=600,000)',
    proj4Def: '+proj=tmerc +lat_0=38 +lon_0=131 +k=1 +x_0=200000 +y_0=600000 +ellps=GRS80 +units=m +no_defs',
    wktPrj: 'PROJCS["Korea 2000 / East Sea Belt 2010",GEOGCS["Korea 2000",DATUM["Geocentric_datum_of_Korea",SPHEROID["GRS 1980",6378137,298.257222101]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433]],PROJECTION["Transverse_Mercator"],PARAMETER["latitude_of_origin",38],PARAMETER["central_meridian",131],PARAMETER["scale_factor",1],PARAMETER["false_easting",200000],PARAMETER["false_northing",600000],UNIT["metre",1]]',
    isTM: true
  },
  'EPSG:5181': {
    code: 'EPSG:5181',
    name: 'Korea 2000 / 중부원점 (500k · 카카오맵)',
    description: '카카오(다음) 지도 및 구 중부원점 기반 납품용 (X=200,000 / Y=500,000)',
    proj4Def: '+proj=tmerc +lat_0=38 +lon_0=127 +k=1 +x_0=200000 +y_0=500000 +ellps=GRS80 +units=m +no_defs',
    wktPrj: 'PROJCS["Korea 2000 / Central Belt",GEOGCS["Korea 2000",DATUM["Geocentric_datum_of_Korea",SPHEROID["GRS 1980",6378137,298.257222101]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433]],PROJECTION["Transverse_Mercator"],PARAMETER["latitude_of_origin",38],PARAMETER["central_meridian",127],PARAMETER["scale_factor",1],PARAMETER["false_easting",200000],PARAMETER["false_northing",500000],UNIT["metre",1]]',
    isTM: true
  },
  'EPSG:5183': {
    code: 'EPSG:5183',
    name: 'Korea 2000 / 동부원점 (500k)',
    description: '영남·강원 동해안 GRS80 500k 원점 납품용 (X=200,000 / Y=500,000)',
    proj4Def: '+proj=tmerc +lat_0=38 +lon_0=129 +k=1 +x_0=200000 +y_0=500000 +ellps=GRS80 +units=m +no_defs',
    wktPrj: 'PROJCS["Korea 2000 / East Belt",GEOGCS["Korea 2000",DATUM["Geocentric_datum_of_Korea",SPHEROID["GRS 1980",6378137,298.257222101]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433]],PROJECTION["Transverse_Mercator"],PARAMETER["latitude_of_origin",38],PARAMETER["central_meridian",129],PARAMETER["scale_factor",1],PARAMETER["false_easting",200000],PARAMETER["false_northing",500000],UNIT["metre",1]]',
    isTM: true
  },
  'EPSG:5180': {
    code: 'EPSG:5180',
    name: 'Korea 2000 / 서부원점 (500k)',
    description: '백령도·서해 도서 GRS80 500k 원점 (X=200,000 / Y=500,000)',
    proj4Def: '+proj=tmerc +lat_0=38 +lon_0=125 +k=1 +x_0=200000 +y_0=500000 +ellps=GRS80 +units=m +no_defs',
    wktPrj: 'PROJCS["Korea 2000 / West Belt",GEOGCS["Korea 2000",DATUM["Geocentric_datum_of_Korea",SPHEROID["GRS 1980",6378137,298.257222101]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433]],PROJECTION["Transverse_Mercator"],PARAMETER["latitude_of_origin",38],PARAMETER["central_meridian",125],PARAMETER["scale_factor",1],PARAMETER["false_easting",200000],PARAMETER["false_northing",500000],UNIT["metre",1]]',
    isTM: true
  },
  'EPSG:5182': {
    code: 'EPSG:5182',
    name: 'Korea 2000 / 제주원점 (550k)',
    description: '제주특별자치도 GRS80 원점 (X=200,000 / Y=550,000)',
    proj4Def: '+proj=tmerc +lat_0=38 +lon_0=127 +k=1 +x_0=200000 +y_0=550000 +ellps=GRS80 +units=m +no_defs',
    wktPrj: 'PROJCS["Korea 2000 / Jeju Belt",GEOGCS["Korea 2000",DATUM["Geocentric_datum_of_Korea",SPHEROID["GRS 1980",6378137,298.257222101]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433]],PROJECTION["Transverse_Mercator"],PARAMETER["latitude_of_origin",38],PARAMETER["central_meridian",127],PARAMETER["scale_factor",1],PARAMETER["false_easting",200000],PARAMETER["false_northing",550000],UNIT["metre",1]]',
    isTM: true
  },
  'EPSG:5184': {
    code: 'EPSG:5184',
    name: 'Korea 2000 / 동해원점 (500k)',
    description: '울릉도·독도 GRS80 500k 원점 (X=200,000 / Y=500,000)',
    proj4Def: '+proj=tmerc +lat_0=38 +lon_0=131 +k=1 +x_0=200000 +y_0=500000 +ellps=GRS80 +units=m +no_defs',
    wktPrj: 'PROJCS["Korea 2000 / East Sea Belt",GEOGCS["Korea 2000",DATUM["Geocentric_datum_of_Korea",SPHEROID["GRS 1980",6378137,298.257222101]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433]],PROJECTION["Transverse_Mercator"],PARAMETER["latitude_of_origin",38],PARAMETER["central_meridian",131],PARAMETER["scale_factor",1],PARAMETER["false_easting",200000],PARAMETER["false_northing",500000],UNIT["metre",1]]',
    isTM: true
  },
  'EPSG:5174': {
    code: 'EPSG:5174',
    name: 'Bessel 1841 / 구 지적도 중부원점',
    description: '구 토지/임야대장, 구 지적도면 (보정 중부원점)',
    proj4Def: '+proj=tmerc +lat_0=38 +lon_0=127.0028902777778 +k=1 +x_0=200000 +y_0=500000 +ellps=bessel +units=m +no_defs +towgs84=-115.80,474.99,674.11,1.16,-2.31,-1.63,6.43',
    wktPrj: 'PROJCS["Korean 1985 / Modified Central Belt",GEOGCS["Korean 1985",DATUM["Korean_Datum_1985",SPHEROID["Bessel 1841",6377397.155,299.1528128]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433]],PROJECTION["Transverse_Mercator"],PARAMETER["latitude_of_origin",38],PARAMETER["central_meridian",127.0028902777778],PARAMETER["scale_factor",1],PARAMETER["false_easting",200000],PARAMETER["false_northing",500000],UNIT["metre",1]]',
    isTM: true
  },
  'EPSG:5179': {
    code: 'EPSG:5179',
    name: 'Korea 2000 / 통합기준점 (UTM-K)',
    description: '전국 단일 좌표계, 네이버 지도, 산림청 등 (X=1,000,000 / Y=2,000,000)',
    proj4Def: '+proj=tmerc +lat_0=38 +lon_0=127.5 +k=0.9996 +x_0=1000000 +y_0=2000000 +ellps=GRS80 +units=m +no_defs',
    wktPrj: 'PROJCS["Korea 2000 / Unified CS",GEOGCS["Korea 2000",DATUM["Geocentric_datum_of_Korea",SPHEROID["GRS 1980",6378137,298.257222101]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433]],PROJECTION["Transverse_Mercator"],PARAMETER["latitude_of_origin",38],PARAMETER["central_meridian",127.5],PARAMETER["scale_factor",0.9996],PARAMETER["false_easting",1000000],PARAMETER["false_northing",2000000],UNIT["metre",1]]',
    isTM: true
  },
  'EPSG:4326': {
    code: 'EPSG:4326',
    name: 'WGS84 경위도 (GPS / 위경도)',
    description: '스마트폰 GPS, 구글 어스 등 위도/경도 도(Degree) 단위 좌표',
    proj4Def: '+proj=longlat +datum=WGS84 +no_defs',
    wktPrj: 'GEOGCS["WGS 84",DATUM["WGS_1984",SPHEROID["WGS 84",6378137,298.257223563]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433]]',
    isTM: false
  },
  'EPSG:3857': {
    code: 'EPSG:3857',
    name: 'WGS84 / Pseudo-Mercator (웹지도)',
    description: '브이월드·구글·OSM 타일 웹 메르카토르 좌표계 (m 단위)',
    proj4Def: '+proj=merc +a=6378137 +b=6378137 +lat_ts=0 +lon_0=0 +x_0=0 +y_0=0 +k=1 +units=m +nadgrids=@null +wktext +no_defs',
    wktPrj: 'PROJCS["WGS 84 / Pseudo-Mercator",GEOGCS["WGS 84",DATUM["WGS_1984",SPHEROID["WGS 84",6378137,298.257223563]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433]],PROJECTION["Mercator_1SP"],PARAMETER["central_meridian",0],PARAMETER["scale_factor",1],PARAMETER["false_easting",0],PARAMETER["false_northing",0],UNIT["metre",1]]',
    isTM: false
  },
  'LOCAL': {
    code: 'LOCAL',
    name: '로컬/현장 상대좌표계 (CAD 단위: m)',
    description: '공사 현장 자체 기준점 또는 일반 캐드 상대좌표 (m 단위 평면 직교 좌표계)',
    proj4Def: '',
    wktPrj: '',
    isTM: false
  }
};

// Initialize proj4 definitions
Object.values(COORDINATE_SYSTEMS).forEach(cs => {
  if (cs.proj4Def && cs.code !== 'EPSG:4326') {
    try {
      proj4.defs(cs.code, cs.proj4Def);
    } catch {
      // Ignored if already registered
    }
  }
});

export function isGeographicCrs(code?: string): boolean {
  return code === 'EPSG:4326';
}

export function shouldReprojectCrs(fromCrs?: string, toCrs?: string): boolean {
  if (!fromCrs || !toCrs) return false;
  if (fromCrs === toCrs) return false;
  if (fromCrs === 'LOCAL' || toCrs === 'LOCAL') return false;
  return Boolean(COORDINATE_SYSTEMS[fromCrs] && COORDINATE_SYSTEMS[toCrs]);
}

/**
 * Convert coordinates between coordinate systems if needed.
 */
export function transformCoords(
  x: number, 
  y: number, 
  fromCrs: string, 
  toCrs: string
): { x: number; y: number } {
  if (!shouldReprojectCrs(fromCrs, toCrs)) {
    return { x, y };
  }
  try {
    const [nx, ny] = proj4(fromCrs, toCrs, [x, y]);
    if (!Number.isFinite(nx) || !Number.isFinite(ny)) return { x, y };
    return { x: nx, y: ny };
  } catch (err) {
    console.warn(`Projection conversion failed from ${fromCrs} to ${toCrs}:`, err);
    return { x, y };
  }
}

export interface ReprojectableCadDataset<
  TPt extends { x: number; y: number; attributes?: Record<string, string | number> },
  TLn extends { id: string; start: { x: number; y: number }; end: { x: number; y: number } },
  TPl extends { id: string; points: Array<{ x: number; y: number; z?: number }>; attributes?: Record<string, string | number> },
  TPg extends { id: string; points: Array<{ x: number; y: number; z?: number }> },
  TTx extends { x: number; y: number; height: number }
> {
  points: TPt[];
  lines: TLn[];
  polylines: TPl[];
  polygons: TPg[];
  texts: TTx[];
}

/**
 * Reprojects an entire CAD dataset between two registered coordinate systems.
 * Safely handles circle/arc center+radius metadata and metric/degree text height scaling.
 */
export function reprojectCadDataset<
  TPt extends { x: number; y: number; attributes?: Record<string, string | number> },
  TLn extends { id: string; start: { x: number; y: number }; end: { x: number; y: number } },
  TPl extends { id: string; points: Array<{ x: number; y: number; z?: number }>; attributes?: Record<string, string | number> },
  TPg extends { id: string; points: Array<{ x: number; y: number; z?: number }> },
  TTx extends { x: number; y: number; height: number }
>(
  data: ReprojectableCadDataset<TPt, TLn, TPl, TPg, TTx>,
  fromCrs?: string,
  toCrs?: string
): ReprojectableCadDataset<TPt, TLn, TPl, TPg, TTx> & {
  reprojected: boolean;
  metricLengths: Map<string, number>;
} {
  const metricLengths = new Map<string, number>();
  const active = shouldReprojectCrs(fromCrs, toCrs);
  if (!active || !fromCrs || !toCrs) {
    return { ...data, reprojected: false, metricLengths };
  }

  const fromGeo = isGeographicCrs(fromCrs);
  const toGeo = isGeographicCrs(toCrs);
  const DEG_TO_M = 111319.49079327358;
  const textScale =
    !fromGeo && toGeo ? 1 / DEG_TO_M : fromGeo && !toGeo ? DEG_TO_M : 1;

  // Record original planar metric lengths when source is metric and target is geographic
  if (!fromGeo && toGeo) {
    for (const ln of data.lines) {
      if (Number.isFinite(ln.start?.x) && Number.isFinite(ln.end?.x)) {
        metricLengths.set(
          ln.id,
          Math.hypot(ln.end.x - ln.start.x, ln.end.y - ln.start.y)
        );
      }
    }
    for (const pl of data.polylines) {
      let len = 0;
      for (let i = 0; i < pl.points.length - 1; i++) {
        len += Math.hypot(pl.points[i + 1].x - pl.points[i].x, pl.points[i + 1].y - pl.points[i].y);
      }
      metricLengths.set(pl.id, len);
    }
    for (const pg of data.polygons) {
      let len = 0;
      for (let i = 0; i < pg.points.length - 1; i++) {
        len += Math.hypot(pg.points[i + 1].x - pg.points[i].x, pg.points[i + 1].y - pg.points[i].y);
      }
      metricLengths.set(pg.id, len);
    }
  }

  const conv = proj4(fromCrs, toCrs);
  const txPt = (x: number, y: number): { x: number; y: number } => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return { x, y };
    try {
      const [nx, ny] = conv.forward([x, y]);
      return Number.isFinite(nx) && Number.isFinite(ny) ? { x: nx, y: ny } : { x, y };
    } catch {
      return { x, y };
    }
  };

  const points = data.points.map(p => {
    const np = txPt(p.x, p.y);
    let attrs = p.attributes;
    if (attrs && textScale !== 1 && attrs.TEXTHEIGHT !== undefined) {
      const th = Number(attrs.TEXTHEIGHT);
      if (Number.isFinite(th) && th > 0) {
        attrs = { ...attrs, TEXTHEIGHT: th * textScale };
      }
    }
    return { ...p, x: np.x, y: np.y, ...(attrs ? { attributes: attrs } : {}) };
  });

  const lines = data.lines.map(l => ({
    ...l,
    start: { ...l.start, ...txPt(l.start.x, l.start.y) },
    end: { ...l.end, ...txPt(l.end.x, l.end.y) }
  }));

  const polylines = data.polylines.map(pl => {
    const nextPts = pl.points.map(pt => {
      const np = txPt(pt.x, pt.y);
      return { ...pt, x: np.x, y: np.y };
    });
    let nextAttrs = pl.attributes;
    if (nextAttrs && (nextAttrs.CIR_CX !== undefined || nextAttrs.DXF_TYPE === 'CIRCLE' || nextAttrs.DXF_TYPE === 'ARC')) {
      const cx = Number(nextAttrs.CIR_CX);
      const cy = Number(nextAttrs.CIR_CY);
      const r = Number(nextAttrs.CIR_R);
      if (Number.isFinite(cx) && Number.isFinite(cy) && Number.isFinite(r) && r > 0) {
        if (toGeo) {
          // Geographic lon/lat is anisotropic: export as exact reprojected polyline instead of distorted CIRCLE
          const cloned = { ...nextAttrs };
          delete cloned.CIR_CX;
          delete cloned.CIR_CY;
          delete cloned.CIR_R;
          delete cloned.ARC_SANG;
          delete cloned.ARC_EANG;
          if (cloned.DXF_TYPE === 'CIRCLE' || cloned.DXF_TYPE === 'ARC') {
            cloned.DXF_TYPE = 'LWPOLYLINE';
          }
          nextAttrs = cloned;
        } else {
          const nc = txPt(cx, cy);
          const nrPt = txPt(cx + r, cy);
          const nr = Math.hypot(nrPt.x - nc.x, nrPt.y - nc.y);
          nextAttrs = {
            ...nextAttrs,
            CIR_CX: Number(nc.x.toFixed(6)),
            CIR_CY: Number(nc.y.toFixed(6)),
            CIR_R: Number((Number.isFinite(nr) && nr > 0 ? nr : r).toFixed(6))
          };
        }
      }
    }
    return { ...pl, points: nextPts, ...(nextAttrs ? { attributes: nextAttrs } : {}) };
  });

  const polygons = data.polygons.map(pg => ({
    ...pg,
    points: pg.points.map(pt => {
      const np = txPt(pt.x, pt.y);
      return { ...pt, x: np.x, y: np.y };
    })
  }));

  const texts = data.texts.map(t => {
    const np = txPt(t.x, t.y);
    return {
      ...t,
      x: np.x,
      y: np.y,
      height: textScale !== 1 && Number.isFinite(t.height) && t.height > 0 ? t.height * textScale : t.height
    };
  });

  return { points, lines, polylines, polygons, texts, reprojected: true, metricLengths };
}
