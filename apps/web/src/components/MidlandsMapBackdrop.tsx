/**
 * Layered Victorian antique-cartography vector map backdrop of the
 * West Midlands / Black Country & surrounding England/Wales borderlands.
 * Designed for SVG viewBox="0 0 1440 1360" behind gameplay routes & tokens.
 */
export function MidlandsMapBackdrop() {
  return (
    <g className="pointer-events-none select-none">
      <defs>
        {/* Deep muted sea / estuary gradient */}
        <linearGradient id="map-sea-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0d161f" />
          <stop offset="50%" stopColor="#12202c" />
          <stop offset="100%" stopColor="#0c151d" />
        </linearGradient>

        {/* Dark antique parchment / charcoal-sepia land gradient */}
        <radialGradient
          id="map-england-grad"
          cx="54%"
          cy="52%"
          r="62%"
          fx="52%"
          fy="50%"
        >
          <stop offset="0%" stopColor="#262019" />
          <stop offset="55%" stopColor="#1d1813" />
          <stop offset="100%" stopColor="#14110e" />
        </radialGradient>

        {/* Slightly deeper slate-umber shading for Wales / Welsh Marches */}
        <linearGradient id="map-wales-grad" x1="0%" y1="30%" x2="100%" y2="70%">
          <stop offset="0%" stopColor="#141210" />
          <stop offset="100%" stopColor="#1a1714" />
        </linearGradient>

        {/* Subtle warm foundry-hearth wash over the Black Country basin */}
        <radialGradient id="map-black-country" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#7c4a1e" stopOpacity="0.13" />
          <stop offset="65%" stopColor="#452712" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#1c1610" stopOpacity="0" />
        </radialGradient>

        {/* Antique brushed brass gradient for border frame & compass rose */}
        <linearGradient id="map-brass-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#c59c5b" />
          <stop offset="45%" stopColor="#8b6836" />
          <stop offset="75%" stopColor="#b58d4e" />
          <stop offset="100%" stopColor="#6c4f26" />
        </linearGradient>

        {/* Soft edge vignette for tabletop depth */}
        <radialGradient id="map-vignette" cx="50%" cy="50%" r="72%">
          <stop offset="68%" stopColor="#090705" stopOpacity="0" />
          <stop offset="100%" stopColor="#090705" stopOpacity="0.58" />
        </radialGradient>

        {/* Subtle antique paper cross-grain texture */}
        <pattern
          id="parchment-grain"
          width="48"
          height="48"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 0 24 H 48 M 24 0 V 48"
            stroke="#a8906a"
            strokeWidth="0.45"
            opacity="0.09"
          />
          <circle cx="8" cy="12" r="0.7" fill="#c7b08a" opacity="0.1" />
          <circle cx="34" cy="30" r="0.6" fill="#000000" opacity="0.18" />
          <circle cx="19" cy="40" r="0.55" fill="#d6be96" opacity="0.08" />
          <circle cx="42" cy="9" r="0.65" fill="#000000" opacity="0.15" />
        </pattern>

        {/* Clip everything geographic inside the ornate brass tabletop border */}
        <clipPath id="map-inner-clip">
          <rect x="28" y="28" width="1384" height="1304" rx="8" />
        </clipPath>
      </defs>

      {/* Outer Dark Walnut Tabletop Rim */}
      <rect x="0" y="0" width="1440" height="1360" rx="12" fill="#110e0b" />

      {/* Clipped Geographic Map Interior */}
      <g clipPath="url(#map-inner-clip)">
        {/* Base Sea / Estuary Fill */}
        <rect x="28" y="28" width="1384" height="1304" fill="url(#map-sea-grad)" />

        {/* Subtle Antique Sea Bathymetry / Wave Lines in NW & SW Waters */}
        <g fill="none" stroke="#244056" strokeWidth="1.2" opacity="0.45">
          <path d="M 28 110 C 80 120, 125 145, 162 195 C 195 240, 155 275, 95 290 C 60 298, 42 305, 28 315" />
          <path d="M 28 150 C 70 158, 108 182, 132 222 C 150 250, 118 268, 70 278" />
          <path d="M 28 1190 C 90 1188, 165 1198, 225 1235 C 260 1256, 255 1295, 215 1332" />
          <path d="M 28 1235 C 88 1236, 155 1248, 200 1278 C 220 1292, 208 1318, 175 1332" />
          <path d="M 28 1280 C 75 1284, 125 1295, 158 1332" />
        </g>

        {/* Great Britain Landmass (England & Wales) with Irish Sea / Mersey NW & Severn Estuary SW */}
        <path
          d="
            M 235 28
            L 1412 28
            L 1412 1332
            L 255 1332
            C 268 1300, 298 1272, 315 1245
            C 322 1232, 300 1226, 275 1232
            C 242 1240, 202 1218, 162 1195
            C 120 1170, 74 1168, 28 1172
            L 28 320
            C 64 312, 108 300, 146 286
            C 178 274, 198 254, 186 232
            C 172 206, 198 185, 225 162
            C 246 144, 240 128, 212 118
            C 188 109, 175 94, 192 75
            C 208 56, 224 44, 235 28
            Z
          "
          fill="url(#map-england-grad)"
          stroke="#4b5a63"
          strokeWidth="2.5"
        />

        {/* Shoreline Inner Highlight / Antique Coastline Hatching */}
        <path
          d="
            M 235 28
            C 224 44, 208 56, 192 75
            C 175 94, 188 109, 212 118
            C 240 128, 246 144, 225 162
            C 198 185, 172 206, 186 232
            C 198 254, 178 274, 146 286
            C 108 300, 64 312, 28 320
          "
          fill="none"
          stroke="#6b5c46"
          strokeWidth="1.2"
          opacity="0.45"
        />
        <path
          d="
            M 28 1172
            C 74 1168, 120 1170, 162 1195
            C 202 1218, 242 1240, 275 1232
            C 300 1226, 322 1232, 315 1245
            C 298 1272, 268 1300, 255 1332
          "
          fill="none"
          stroke="#6b5c46"
          strokeWidth="1.2"
          opacity="0.45"
        />

        {/* Wales / Welsh Marches Western Territory Fill */}
        <path
          d="
            M 28 320
            C 64 312, 108 300, 146 286
            C 172 276, 190 264, 194 252
            C 206 310, 216 375, 205 445
            C 194 510, 152 555, 134 615
            C 118 670, 132 735, 156 798
            C 182 866, 166 938, 154 1008
            C 142 1074, 164 1136, 196 1210
            C 150 1188, 92 1168, 28 1172
            Z
          "
          fill="url(#map-wales-grad)"
        />

        {/* Welsh Border / Offa's Dyke Antique Cartographic Dashed Line */}
        <path
          d="
            M 194 252
            C 206 310, 216 375, 205 445
            C 194 510, 152 555, 134 615
            C 118 670, 132 735, 156 798
            C 182 866, 166 938, 154 1008
            C 142 1074, 164 1136, 196 1210
          "
          fill="none"
          stroke="#9c8056"
          strokeWidth="2"
          strokeDasharray="9 5 2 5"
          opacity="0.42"
        />

        {/* Subtle Black Country Industrial Hearth Warmth */}
        <ellipse
          cx="685"
          cy="820"
          rx="275"
          ry="195"
          fill="url(#map-black-country)"
        />

        {/* Regional Topographic Elevation Contours (Muted Antique Sepia-Gold) */}
        <g fill="none" stroke="#8f7854" strokeWidth="1.15">
          {/* Peak District / Pennine Uplands (North-East) */}
          <path
            d="M 555 28 C 580 120, 650 205, 765 215 C 885 225, 1000 185, 1085 110 C 1118 80, 1135 52, 1148 28"
            opacity="0.17"
          />
          <path
            d="M 620 28 C 645 96, 705 160, 795 168 C 880 176, 965 142, 1028 86 C 1052 64, 1066 44, 1074 28"
            opacity="0.14"
          />
          <path
            d="M 695 28 C 720 78, 762 118, 822 122 C 885 126, 945 96, 982 28"
            opacity="0.11"
          />

          {/* Shropshire Hills & Wrekin Ridge (West) */}
          <path
            d="M 185 685 C 218 638, 295 628, 355 668 C 415 708, 412 802, 352 848 C 292 892, 204 872, 174 812 C 154 772, 158 722, 185 685 Z"
            opacity="0.14"
          />
          <path
            d="M 225 718 C 252 686, 305 680, 342 708 C 378 735, 372 788, 334 815 C 296 842, 240 828, 220 790 C 206 764, 208 738, 225 718 Z"
            opacity="0.11"
          />

          {/* Cannock Chase Uplands (Central Staffordshire) */}
          <path
            d="M 548 538 C 605 505, 692 515, 728 565 C 760 610, 726 672, 658 684 C 588 696, 518 660, 516 604 C 514 574, 526 552, 548 538 Z"
            opacity="0.13"
          />

          {/* Malvern & Wyre Hills (South-West) */}
          <path
            d="M 255 985 C 310 945, 395 955, 435 1015 C 472 1072, 442 1152, 374 1175 C 306 1198, 232 1158, 218 1092 C 208 1046, 224 1008, 255 985 Z"
            opacity="0.13"
          />

          {/* Cotswold Escarpment (South / South-East) */}
          <path
            d="M 480 1332 C 545 1235, 665 1175, 815 1172 C 958 1170, 1082 1218, 1178 1332"
            opacity="0.16"
          />
          <path
            d="M 565 1332 C 625 1255, 720 1212, 835 1212 C 948 1212, 1042 1250, 1110 1332"
            opacity="0.12"
          />

          {/* Trent Valley Broad Basin Contours (East / North-East) */}
          <path
            d="M 1035 395 C 1105 335, 1215 300, 1320 278 C 1365 268, 1392 252, 1412 238"
            opacity="0.14"
          />
          <path
            d="M 1075 455 C 1150 398, 1260 365, 1360 342 C 1385 336, 1400 330, 1412 325"
            opacity="0.11"
          />
        </g>

        {/* Major Rivers of the West Midlands (Muted Slate-Blue so Canal Links Pop!) */}
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* River Severn: Wales -> Shrewsbury -> Coalbrookdale (Ironbridge) -> Worcester -> Gloucester -> Estuary */}
          <path
            d="M 28 632 C 82 642, 122 668, 168 662 C 228 654, 274 696, 330 738 C 378 774, 386 855, 396 925 C 406 998, 462 1046, 466 1112 C 470 1176, 398 1218, 326 1252 C 296 1266, 274 1288, 255 1318"
            stroke="#0e1a24"
            strokeWidth="10"
            opacity="0.55"
          />
          <path
            d="M 28 632 C 82 642, 122 668, 168 662 C 228 654, 274 696, 330 738 C 378 774, 386 855, 396 925 C 406 998, 462 1046, 466 1112 C 470 1176, 398 1218, 326 1252 C 296 1266, 274 1288, 255 1318"
            stroke="#2a4c63"
            strokeWidth="5"
            opacity="0.72"
          />

          {/* River Trent: Stoke-on-Trent -> Stone -> Burton-on-Trent -> Derby/Nottingham -> Trent Valley */}
          <path
            d="M 432 165 C 438 228, 456 305, 462 394 C 468 475, 558 518, 658 515 C 775 512, 882 508, 965 468 C 1048 428, 1112 342, 1212 292 C 1282 256, 1348 212, 1412 162"
            stroke="#0e1a24"
            strokeWidth="9.5"
            opacity="0.52"
          />
          <path
            d="M 432 165 C 438 228, 456 305, 462 394 C 468 475, 558 518, 658 515 C 775 512, 882 508, 965 468 C 1048 428, 1112 342, 1212 292 C 1282 256, 1348 212, 1412 162"
            stroke="#2a4c63"
            strokeWidth="4.6"
            opacity="0.7"
          />

          {/* River Derwent: Belper -> Derby -> Trent */}
          <path
            d="M 932 55 C 940 112, 950 185, 972 252 C 988 302, 1008 355, 1042 405"
            stroke="#27475d"
            strokeWidth="3.2"
            opacity="0.65"
          />

          {/* River Dove: Moorlands -> Uttoxeter -> Trent */}
          <path
            d="M 672 185 C 696 245, 725 292, 755 348 C 792 415, 862 465, 940 478"
            stroke="#27475d"
            strokeWidth="2.8"
            opacity="0.6"
          />

          {/* River Tame: Black Country -> Tamworth -> Trent */}
          <path
            d="M 762 745 C 820 715, 905 685, 968 625 C 1002 592, 1012 532, 985 460"
            stroke="#27475d"
            strokeWidth="2.8"
            opacity="0.58"
          />

          {/* Warwickshire River Avon: East of Coventry -> South of Redditch -> Severn near Tewkesbury */}
          <path
            d="M 1345 815 C 1265 865, 1185 932, 1085 995 C 972 1068, 868 1138, 738 1168 C 620 1195, 515 1192, 430 1196"
            stroke="#27475d"
            strokeWidth="3.2"
            opacity="0.6"
          />

          {/* River Thames (Upper): Cotswolds -> Oxford -> Southeast */}
          <path
            d="M 885 1332 C 962 1285, 1042 1255, 1142 1245 C 1228 1236, 1318 1262, 1412 1304"
            stroke="#27475d"
            strokeWidth="3.6"
            opacity="0.62"
          />

          {/* River Mersey: North-West past Warrington into Irish Sea */}
          <path
            d="M 412 58 C 355 82, 305 104, 255 122 C 220 134, 198 128, 178 112"
            stroke="#2a4c63"
            strokeWidth="4.2"
            opacity="0.72"
          />
        </g>

        {/* Subtle Paper Grain & Antique Cartographic Graticule Grid */}
        <rect
          x="28"
          y="28"
          width="1384"
          height="1304"
          fill="url(#parchment-grain)"
        />
        <g stroke="#967c56" strokeWidth="0.7" opacity="0.13">
          {/* Latitude lines */}
          <line x1="28" y1="260" x2="1412" y2="260" />
          <line x1="28" y1="540" x2="1412" y2="540" />
          <line x1="28" y1="820" x2="1412" y2="820" />
          <line x1="28" y1="1100" x2="1412" y2="1100" />
          {/* Longitude lines */}
          <line x1="310" y1="28" x2="310" y2="1332" />
          <line x1="620" y1="28" x2="620" y2="1332" />
          <line x1="930" y1="28" x2="930" y2="1332" />
          <line x1="1240" y1="28" x2="1240" y2="1332" />
        </g>

        {/* Muted Engraved Regional Cartographic Labels */}
        <g
          fontFamily="Georgia, 'Times New Roman', serif"
          fill="#a68d67"
          textAnchor="middle"
        >
          <text
            x="105"
            y="188"
            fontSize="14"
            fontStyle="italic"
            letterSpacing="0.22em"
            fill="#567d96"
            opacity="0.58"
          >
            IRISH SEA
          </text>
          <text
            x="118"
            y="1282"
            fontSize="13.5"
            fontStyle="italic"
            letterSpacing="0.18em"
            fill="#567d96"
            opacity="0.62"
          >
            SEVERN ESTUARY
          </text>
          <text
            x="92"
            y="550"
            fontSize="20"
            fontWeight="600"
            letterSpacing="0.34em"
            opacity="0.28"
          >
            WALES
          </text>
          <text
            x="96"
            y="885"
            fontSize="12"
            fontStyle="italic"
            letterSpacing="0.22em"
            opacity="0.26"
          >
            WELSH MARCHES
          </text>
          <text
            x="805"
            y="84"
            fontSize="13"
            letterSpacing="0.26em"
            opacity="0.3"
          >
            PEAK DISTRICT
          </text>
          <text
            x="1148"
            y="185"
            fontSize="12.5"
            fontStyle="italic"
            letterSpacing="0.22em"
            opacity="0.32"
          >
            TRENT VALLEY
          </text>
          <text
            x="445"
            y="148"
            fontSize="11.5"
            letterSpacing="0.22em"
            opacity="0.28"
          >
            THE POTTERIES
          </text>
          <text
            x="255"
            y="590"
            fontSize="12.5"
            letterSpacing="0.24em"
            opacity="0.26"
          >
            SHROPSHIRE
          </text>
          <text
            x="645"
            y="832"
            fontSize="13"
            fontWeight="600"
            letterSpacing="0.25em"
            opacity="0.28"
          >
            BLACK COUNTRY
          </text>
          <text
            x="1058"
            y="802"
            fontSize="13"
            letterSpacing="0.25em"
            opacity="0.26"
          >
            WARWICKSHIRE
          </text>
          <text
            x="725"
            y="1256"
            fontSize="13"
            fontStyle="italic"
            letterSpacing="0.26em"
            opacity="0.28"
          >
            COTSWOLD HILLS
          </text>
        </g>

        {/* Ornate Vintage Brass Compass Rose (Mid-Left Open Area) */}
        <g transform="translate(132, 398)" opacity="0.82">
          {/* Outer calibrated compass rings */}
          <circle
            r="60"
            fill="#14110d"
            fillOpacity="0.65"
            stroke="url(#map-brass-grad)"
            strokeWidth="2"
          />
          <circle
            r="53"
            fill="none"
            stroke="#8b6836"
            strokeWidth="0.9"
            strokeDasharray="2 4"
          />
          <circle
            r="43"
            fill="none"
            stroke="#6f532b"
            strokeWidth="0.8"
          />

          {/* Intercardinal NE/SE/SW/NW shaded points */}
          <g>
            {[45, 135, 225, 315].map((deg) => (
              <g key={deg} transform={`rotate(${deg})`}>
                <polygon points="0,-38 6,-7 0,0" fill="#a8844c" />
                <polygon points="0,-38 -6,-7 0,0" fill="#47351c" />
              </g>
            ))}
          </g>

          {/* Main Cardinal N/E/S/W two-tone star points */}
          <g>
            {[0, 90, 180, 270].map((deg) => (
              <g key={deg} transform={`rotate(${deg})`}>
                <polygon
                  points="0,-49 8.5,-9 0,0"
                  fill="#d4ae6a"
                  stroke="#3b2b14"
                  strokeWidth="0.6"
                />
                <polygon
                  points="0,-49 -8.5,-9 0,0"
                  fill="#5c4321"
                  stroke="#3b2b14"
                  strokeWidth="0.6"
                />
              </g>
            ))}
          </g>

          {/* Center brass medallion */}
          <circle
            r="6.5"
            fill="#1d1710"
            stroke="#d4ae6a"
            strokeWidth="1.8"
          />
          <circle r="2.2" fill="#d4ae6a" />

          {/* Serif Cardinal Letters */}
          <g
            fontFamily="Georgia, 'Times New Roman', serif"
            fontWeight="700"
            fill="#d4ae6a"
            textAnchor="middle"
          >
            <text x="0" y="-65" fontSize="14">
              N
            </text>
            <text x="69" y="4.5" fontSize="12">
              E
            </text>
            <text x="0" y="75" fontSize="12">
              S
            </text>
            <text x="-70" y="4.5" fontSize="12">
              W
            </text>
          </g>
        </g>

        {/* Victorian Cartographic Title Cartouche (Upper-Right Open Corner) */}
        <g transform="translate(1276, 98)" opacity="0.86">
          <rect
            x="-108"
            y="-44"
            width="216"
            height="84"
            rx="6"
            fill="#16120e"
            fillOpacity="0.84"
            stroke="url(#map-brass-grad)"
            strokeWidth="1.8"
          />
          <rect
            x="-102"
            y="-38"
            width="204"
            height="72"
            rx="3.5"
            fill="none"
            stroke="#7a5b30"
            strokeWidth="0.8"
          />
          <text
            x="0"
            y="-14"
            textAnchor="middle"
            fontFamily="Georgia, 'Times New Roman', serif"
            fontSize="14.5"
            fontWeight="700"
            letterSpacing="0.16em"
            fill="#d6b274"
          >
            IRON &amp; CANAL
          </text>
          <line
            x1="-68"
            y1="-5"
            x2="68"
            y2="-5"
            stroke="#8b6836"
            strokeWidth="0.9"
          />
          <text
            x="0"
            y="11"
            textAnchor="middle"
            fontFamily="Georgia, 'Times New Roman', serif"
            fontSize="10"
            letterSpacing="0.18em"
            fill="#a98e64"
          >
            THE WEST MIDLANDS
          </text>
          <text
            x="0"
            y="25"
            textAnchor="middle"
            fontFamily="Georgia, 'Times New Roman', serif"
            fontSize="9"
            fontStyle="italic"
            letterSpacing="0.12em"
            fill="#806b4c"
          >
            Industrial Survey • 1770–1870
          </text>
        </g>

        {/* Antique Scale of Miles Bar (Lower-Right Open Corner) */}
        <g transform="translate(1312, 1286)" opacity="0.72">
          <text
            x="0"
            y="-10"
            textAnchor="middle"
            fontFamily="Georgia, 'Times New Roman', serif"
            fontSize="9"
            letterSpacing="0.18em"
            fill="#a98e64"
          >
            SCALE OF MILES
          </text>
          <rect
            x="-60"
            y="-3"
            width="120"
            height="6"
            fill="#1a1510"
            stroke="#9c7944"
            strokeWidth="1"
          />
          <rect x="-60" y="-3" width="30" height="6" fill="#9c7944" />
          <rect x="0" y="-3" width="30" height="6" fill="#9c7944" />
          <g
            fontFamily="Georgia, 'Times New Roman', serif"
            fontSize="8.5"
            fill="#9c8460"
            textAnchor="middle"
          >
            <text x="-60" y="14">
              0
            </text>
            <text x="-30" y="14">
              5
            </text>
            <text x="0" y="14">
              10
            </text>
            <text x="60" y="14">
              20
            </text>
          </g>
        </g>

        {/* Soft Tabletop Vignette */}
        <rect
          x="28"
          y="28"
          width="1384"
          height="1304"
          fill="url(#map-vignette)"
        />
      </g>

      {/* Ornate Double-Ruled Brass Tabletop Border Frame */}
      <rect
        x="18"
        y="18"
        width="1404"
        height="1324"
        rx="10"
        fill="none"
        stroke="url(#map-brass-grad)"
        strokeWidth="3"
        opacity="0.82"
      />
      <rect
        x="26"
        y="26"
        width="1388"
        height="1308"
        rx="7"
        fill="none"
        stroke="#6f532b"
        strokeWidth="1.2"
        opacity="0.75"
      />

      {/* Graticule Degree Labels along Brass Frame */}
      <g
        fontFamily="Georgia, 'Times New Roman', serif"
        fontSize="9"
        fill="#9a7d52"
        opacity="0.65"
        textAnchor="middle"
      >
        <text x="310" y="13">
          2°30′W
        </text>
        <text x="620" y="13">
          2°00′W
        </text>
        <text x="930" y="13">
          1°30′W
        </text>
        <text x="1240" y="13">
          1°00′W
        </text>
        <text x="310" y="1354">
          2°30′W
        </text>
        <text x="620" y="1354">
          2°00′W
        </text>
        <text x="930" y="1354">
          1°30′W
        </text>
        <text x="1240" y="1354">
          1°00′W
        </text>
      </g>

      {/* Corner Brass Rivet Flourishes */}
      {[
        [26, 26],
        [1414, 26],
        [26, 1334],
        [1414, 1334],
      ].map(([cx, cy], idx) => (
        <g key={idx} transform={`translate(${cx}, ${cy})`}>
          <circle
            r="7.5"
            fill="#1a140e"
            stroke="url(#map-brass-grad)"
            strokeWidth="2"
          />
          <circle r="2.6" fill="#c59c5b" />
        </g>
      ))}
    </g>
  );
}
