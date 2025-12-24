// ============================================
// Outer Wilds 3D 星图 - 主程序文件
// ============================================

// 导入 Three.js 核心库
import * as THREE from 'three';
// 导入轨道控制器，用于实现鼠标交互（旋转、平移、缩放）
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// ============================================
// 背景音乐设置
// ============================================
const bgMusic = document.getElementById('bgMusic');
if (bgMusic) {
    bgMusic.volume = 0.3; // 设置音量为30%
    
    // 尝试播放音乐，处理浏览器的自动播放策略
    const playPromise = bgMusic.play();
    if (playPromise !== undefined) {
        playPromise.then(() => {
            console.log('背景音乐开始播放');
        }).catch(error => {
            console.log('自动播放被阻止，将在用户交互时播放:', error);
            // 如果自动播放被阻止，在用户第一次点击时播放
            document.addEventListener('click', function playOnClick() {
                bgMusic.play();
                document.removeEventListener('click', playOnClick);
            }, { once: true });
        });
    }
}

// ============================================
// Three.js 场景基础设置
// ============================================

// 创建3D场景
const scene = new THREE.Scene();
// scene.fog = new THREE.FogExp2(0x050508, 0.002); // 雾效果（已禁用，因为会导致场景过暗）

// 创建透视投影相机
// 参数: 视场角度(60°), 宽高比, 近裁切面(1), 远裁切面(10000)
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 1, 10000);
camera.position.set(0, 400, 600); // 设置相机初始位置

// 创建 WebGL 渲染器
const renderer = new THREE.WebGLRenderer({ antialias: true }); // 启用抗锯齿
renderer.setSize(window.innerWidth, window.innerHeight); // 设置渲染尺寸
renderer.setPixelRatio(window.devicePixelRatio); // 设置像素比，支持高清屏
renderer.shadowMap.enabled = true; // 启用阴影
renderer.shadowMap.type = THREE.PCFSoftShadowMap; // 使用柔和阴影
document.body.appendChild(renderer.domElement); // 将渲染器添加到页面

// 创建轨道控制器，实现鼠标交互
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; // 启用阻尼（惯性效果）
controls.dampingFactor = 0.05; // 阻尼系数
controls.minDistance = 20; // 最小缩放距离
controls.maxDistance = 1500; // 最大缩放距离

// ============================================
// 光源设置
// ============================================

// 环境光：提供全局基础照明
const ambientLight = new THREE.AmbientLight(0x404040, 2); // 颜色: 深灰色, 强度: 2
scene.add(ambientLight);

// 太阳点光源：从太阳位置发出的光
const sunLight = new THREE.PointLight(0xffaa55, 4, 5000, 0.5); // 颜色: 暖橙色, 强度: 4, 范围: 5000, 衰减: 0.5
sunLight.position.set(0, 0, 0); // 位于场景中心
sunLight.castShadow = true; // 启用阴影投射
sunLight.shadow.mapSize.width = 2048; // 阴影贴图宽度
sunLight.shadow.mapSize.height = 2048; // 阴影贴图高度
scene.add(sunLight);

// ============================================
// 背景星空
// ============================================

// 创建星星的几何体
const starGeometry = new THREE.BufferGeometry();
const starCount = 1500; // 星星数量
const starPositions = new Float32Array(starCount * 3); // 每颗星需要xyz三个坐标

// 随机生成星星位置
for(let i=0; i<starCount*3; i++) {
    starPositions[i] = (Math.random() - 0.5) * 4000; // 在-2000到2000的立方体空间内随机分布
}
starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));

// 星星材质：白色点状
const starMaterial = new THREE.PointsMaterial({ 
    color: 0xffffff,      // 颜色: 白色
    size: 2.0,            // 点大小
    sizeAttenuation: false // 禁用大小衰减，星星始终保持相同大小
});

// 创建星空粒子系统并添加到场景
const starField = new THREE.Points(starGeometry, starMaterial);
scene.add(starField);

// ============================================
// 辅助工具
// ============================================

const textureLoader = new THREE.TextureLoader(); // 纹理加载器
const raycaster = new THREE.Raycaster();         // 射线检测器，用于鼠标点击检测
const mouse = new THREE.Vector2();               // 鼠标坐标向量

// ============================================
// 动态轨迹工具函数
// ============================================

/**
 * 创建轨迹网格
 * 用于显示行星/彗星的运动轨迹，类似彗星尾巴的效果
 * @param {number} colorHex - 轨迹颜色（十六进制）
 * @returns {Object} 轨迹对象，包含网格、位置、颜色等属性
 */
function createTrailMesh(colorHex) {
    const segments = 100; // 轨迹分段数
    const geometry = new THREE.BufferGeometry();
    
    // 创建顶点位置和颜色数组
    // 每个分段有2个顶点（左右两侧），每个顶点有3个分量(xyz)
    const positions = new Float32Array(segments * 2 * 3);
    const colors = new Float32Array(segments * 2 * 3);
    const indices = []; // 三角形索引

    // 构建三角形索引，将顶点连接成带状网格
    for (let i = 0; i < segments - 1; i++) {
        const a = i * 2;       // 当前段左侧点
        const b = i * 2 + 1;   // 当前段右侧点
        const c = (i + 1) * 2; // 下一段左侧点
        const d = (i + 1) * 2 + 1; // 下一段右侧点
        // 每个矩形由两个三角形组成
        indices.push(a, b, c); // 第一个三角形
        indices.push(b, d, c); // 第二个三角形
    }
    
    geometry.setIndex(indices);
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    // 轨迹材质：使用顶点颜色、双面渲染、透明混合
    const material = new THREE.MeshBasicMaterial({
        vertexColors: true,              // 使用顶点颜色
        side: THREE.DoubleSide,          // 双面渲染
        transparent: true,               // 启用透明
        opacity: 0.6,                    // 基础不透明度
        depthWrite: false,               // 禁用深度写入，避免遮挡其他物体
        blending: THREE.AdditiveBlending // 叠加混合模式，让轨迹更亮
    });
    
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false; // 禁用视锥体裁剪，确保轨迹始终可见
    scene.add(mesh);
    
    return { 
        mesh,           // 网格对象
        positions,      // 位置数组引用
        colors,         // 颜色数组引用
        segments,       // 分段数
        baseColor: new THREE.Color(colorHex) // 基础颜色
    };
}

/**
 * 更新轨迹网格
 * 根据天体的当前位置和历史轨迹更新轨迹网格的顶点数据
 * @param {Object} body - 天体数据对象
 * @param {Object} trailObj - 轨迹对象
 */
function updateTrail(body, trailObj) {
    const segments = trailObj.segments;
    
    // 根据天体类型设置轨迹长度
    // 对于彗星，使用完整椭圆轨道
    // 对于行星和双星系统，使用完整圆形轨道
    let trailLength;
    if (body.type === 'comet') {
        trailLength = Math.PI * 2.0; // 彗星使用完整椭圆轨道
    } else {
        trailLength = Math.PI * 2.3; // 其他天体使用完整圆形轨道
    }
    
    // 获取当前轨道角度
    let currentAngle = 0;
    if (body.type === 'planet' || body.type === 'barycenter') {
         currentAngle = body.pivot.rotation.y; // 行星使用pivot的旋转角度
    } else if (body.type === 'comet') {
         currentAngle = body.angle; // 彗星使用其轨道角度
    }

    const positions = trailObj.positions;
    const colors = trailObj.colors;
    const color = trailObj.baseColor;
    
    // 计算轨迹宽度（基于天体半径）
    const baseWidth = (body.radius || 10) * 0.05;

    // 遍历所有分段，计算每个点的位置和颜色
    for (let i = 0; i < segments; i++) {
        const t = i / (segments - 1); // t: 0(头部) 到 1(尾部)
        const angle = currentAngle - t * trailLength; // 从当前角度向后计算
        
        /**
         * 根据角度获取位置的辅助函数
         * @param {number} a - 角度
         * @returns {THREE.Vector3} 3D位置向量
         */
        const getPosAt = (a) => {
            if (body.type === 'comet') {
                // 彗星的椭圆轨道计算
                // 椭圆中心偏移 c，使太阳位于焦点
                const cx = Math.cos(a) * body.a - body.c;  // 减去焦点偏移，使太阳在焦点
                const cz = Math.sin(a) * body.b;           // 椭圆z坐标

                // Apply Inclination (rotate around X-axis of the orbit plane)
                // Set inclination to 0 for standard "map-like" view as requested
                const inc = 0;
                const y = cz * Math.sin(inc);
                const cz_tilted = cz * Math.cos(inc);

                // 应用轨道旋转
                const rx = cx * Math.cos(body.rotation) - cz_tilted * Math.sin(body.rotation);
                const rz = cx * Math.sin(body.rotation) + cz_tilted * Math.cos(body.rotation);
                return new THREE.Vector3(rx, y, rz);
            } else {
                // 行星的圆形轨道计算
                return new THREE.Vector3(
                    Math.cos(a) * body.distance, 
                    0, 
                    -Math.sin(a) * body.distance
                );
            }
        };
        
        const pos = getPosAt(angle);          // 当前点位置
        const nextPos = getPosAt(angle - 0.05); // 稍后一点的位置，用于计算切线
        
        // 计算切线方向
        const dir = new THREE.Vector3().subVectors(pos, nextPos).normalize();
        const up = new THREE.Vector3(0, 1, 0); // 上方向
        // 计算法线方向（垂直于切线的水平方向）
        const normal = new THREE.Vector3().crossVectors(dir, up).normalize();
        
        // 计算宽度：头部(t=0)最宽，尾部(t=1)最窄
        const width = baseWidth * (1 - t); 
        
        // 计算左右两个顶点位置
        const v1 = new THREE.Vector3().copy(pos).add(normal.clone().multiplyScalar(width));
        const v2 = new THREE.Vector3().copy(pos).add(normal.clone().multiplyScalar(-width));
        
        // 填充位置数组
        positions[i*6] = v1.x; positions[i*6+1] = v1.y; positions[i*6+2] = v1.z;
        positions[i*6+3] = v2.x; positions[i*6+4] = v2.y; positions[i*6+5] = v2.z;
        
        // 计算颜色渐变：头部最亮，尾部渐变为黑色/透明
        const intensity = Math.pow(1 - t, 1.5); // 非线性衰减
        
        // 填充颜色数组（左右两点相同颜色）
        colors[i*6] = color.r * intensity;
        colors[i*6+1] = color.g * intensity;
        colors[i*6+2] = color.b * intensity;
        
        colors[i*6+3] = color.r * intensity;
        colors[i*6+4] = color.g * intensity;
        colors[i*6+5] = color.b * intensity;
    }
    
    // 标记属性需要更新
    trailObj.mesh.geometry.attributes.position.needsUpdate = true;
    trailObj.mesh.geometry.attributes.color.needsUpdate = true;
}

// ============================================
// 天体数据存储
// ============================================

// 所有天体的数据数组，包括太阳、行星、彗星等
const celestialBodies = [];

// 已移除 createOrbitLine 函数（改用动态轨迹）


// ============================================
// 天体创建
// ============================================

// ------------------------------------------
// 1. 太阳 (Sun)
// ------------------------------------------

// 创建太阳球体
const sunGeometry = new THREE.SphereGeometry(40, 64, 64); // 半径:40, 细分:64x64
const sunMaterial = new THREE.MeshBasicMaterial({ color: 0xffdd44 }); // 亮黄色，不受光照影响
const sunMesh = new THREE.Mesh(sunGeometry, sunMaterial);
sunMesh.add(sunLight); // 将点光源添加到太阳

// 太阳光晕效果（使用Sprite实现）
const spriteMaterial = new THREE.SpriteMaterial({ 
    map: createGlowTexture(),             // 使用程序化生成的光晕纹理
    color: 0xffaa00,                      // 暖橙色
    transparent: true,                    // 启用透明
    opacity: 1.0,                         // 完全不透明
    blending: THREE.AdditiveBlending      // 叠加混合模式
});
const sunGlow = new THREE.Sprite(spriteMaterial);
sunGlow.scale.set(300, 300, 1); // 放大光晕尺寸

// 光晕渲染设置
sunGlow.material.depthWrite = false;     // 禁用深度写入
sunGlow.frustumCulled = false;           // 禁用视锥体裁剪
sunGlow.visible = true;                  // 确保可见
sunGlow.matrixAutoUpdate = true;         // 确保矩阵自动更新

// 禁用光晕的射线检测，防止覆盖其他天体的点击事件
sunGlow.material.side = THREE.DoubleSide;
sunGlow.userData = sunGlow.userData || {};
sunGlow.userData.raycastDisabled = true;
sunGlow.raycast = function() {}; // 重写raycast方法，禁用检测

sunMesh.add(sunGlow);
scene.add(sunMesh);

// 将太阳添加到天体列表
celestialBodies.push({ 
    mesh: sunMesh, 
    type: 'star', 
    radius: 40, 
    name: "太阳 (Sun)", 
    desc: "星系的中心，所有天体都围绕它运行。" 
});

// ------------------------------------------
// 2. 行星创建函数
// ------------------------------------------

/**
 * 创建行星
 * @param {string} name - 行星名称
 * @param {number} size - 行星半径
 * @param {number} color - 行星颜色（十六进制）
 * @param {number} distance - 到太阳的距离
 * @param {number} speed - 公转速度
 * @param {string} desc - 描述文字
 * @returns {Object} 行星数据对象
 */
function createPlanet(name, size, color, distance, speed, desc) {
    // 创建轨道枢轴（用于行星绕太阳旋转）
    const pivot = new THREE.Object3D();
    pivot.rotation.y = Math.random() * Math.PI * 2; // 随机初始角度
    scene.add(pivot);

    // 创建行星网格
    const geometry = new THREE.SphereGeometry(size, 32, 32);
    const material = new THREE.MeshStandardMaterial({ 
        color: color,      // 行星颜色
        roughness: 0.8,    // 粗糙度
        metalness: 0.1     // 金属度
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;     // 投射阴影
    mesh.receiveShadow = true;  // 接收阴影
    
    // 将行星放置在轨道位置
    mesh.position.x = distance;
    
    // 将行星添加到枢轴（这样旋转pivot就能让行星绕轨道运动）
    pivot.add(mesh);

    // 构建行星数据对象
    const bodyData = {
        name: name,                    // 名称
        type: 'planet',                // 类型
        mesh: mesh,                    // 3D网格
        pivot: pivot,                  // 轨道枢轴
        distance: distance,            // 轨道半径
        speed: speed * 0.2,            // 公转速度（应用全局速度修正）
        radius: size,                  // 行星半径（用于相机缩放）
        desc: desc,                    // 描述
        moons: [],                     // 卫星列表
        trail: createTrailMesh(color)  // 动态轨迹
    };
    celestialBodies.push(bodyData);
    return bodyData;
}

// ------------------------------------------
// 3. 沙漏双星 (Hourglass Twins) - 特殊的双星系统
// ------------------------------------------

const twinsOrbitRadius = 110; // 双星的轨道半径
// createOrbitLine(twinsOrbitRadius); // 已移除静态轨道线

// 双星的公转枢轴
const twinsPivot = new THREE.Object3D();
scene.add(twinsPivot);

// 灰烬双星 (Ash Twin) - 灰白色的星球
const ashTwinGeo = new THREE.SphereGeometry(10, 32, 32);
const ashTwinMat = new THREE.MeshStandardMaterial({ color: 0xddccaa }); // 米黄色
const ashTwin = new THREE.Mesh(ashTwinGeo, ashTwinMat);
ashTwin.castShadow = true; 
ashTwin.receiveShadow = true;

// 余烬双星 (Ember Twin) - 橙红色的星球
const emberTwinGeo = new THREE.SphereGeometry(10, 32, 32);
const emberTwinMat = new THREE.MeshStandardMaterial({ color: 0xcc6644 }); // 橙红色
const emberTwin = new THREE.Mesh(emberTwinGeo, emberTwinMat);
emberTwin.castShadow = true; 
emberTwin.receiveShadow = true;

// 双星容器（用于双星互相绕转）
const twinsGroup = new THREE.Object3D();
twinsGroup.position.x = twinsOrbitRadius; // 放置在轨道位置
twinsPivot.add(twinsGroup);

// 设置双星的相对位置
ashTwin.position.x = 16;     // 灰烬双星在右侧
emberTwin.position.x = -16;  // 余烬双星在左侧
twinsGroup.add(ashTwin);
twinsGroup.add(emberTwin);

// 沙柱（连接两颗星球的沙流）
const sandGeo = new THREE.CylinderGeometry(1, 1, 32, 8, 1, true); // 圆柱体
const sandMat = new THREE.MeshBasicMaterial({ 
    color: 0xdca875,       // 沙地颜色
    transparent: true, 
    opacity: 0.4           // 半透明
});
const sandStream = new THREE.Mesh(sandGeo, sandMat);
sandStream.rotation.z = Math.PI / 2; // 横置圆柱
twinsGroup.add(sandStream);

// 添加沙漏双星到天体列表
celestialBodies.push({
    name: "沙漏双星 (Hourglass Twins)",
    mesh: twinsGroup,           // 相机跟踪的目标
    realMesh: ashTwin,          // 射线检测的目标
    pivot: twinsPivot,          // 公转枢轴
    speed: 0.8 * 0.2,           // 公转速度
    localSpeed: 2.0,            // 双星互绕速度
    type: 'barycenter',         // 类型：质心系统
    radius: 25,                 // 用于相机缩放的约略半径
    distance: twinsOrbitRadius, // 用于轨迹计算
    desc: "灰烬双星与余烬双星，通过沙柱紧密相连的两个天体。",
    trail: createTrailMesh(0xdca875) // 沙色轨迹
});

// 也将余烬双星添加到检测列表（让两颗星都可以点击）
celestialBodies.push({
    name: "沙漏双星 (Hourglass Twins)",
    mesh: twinsGroup,
    realMesh: emberTwin,
    type: 'part_of_group',       // 类型：组的一部分
    desc: "灰烬双星与余烬双星，通过沙柱紧密相连的两个天体。"
});


// ------------------------------------------
// 4. 各行星及其卫星
// ------------------------------------------

// 木炉星 (Timber Hearth) - 哈斯人的家园
const timber = createPlanet(
    "木炉星 (Timber Hearth)", 
    16,       // 半径
    0x447744, // 绿色
    200,      // 轨道半径
    0.5,      // 公转速度
    "哈斯人的家园，表面布满撞击坑和森林。"
);

// 木炉星的卫星：附属岩 (Attlerock)
const attlerockGeo = new THREE.SphereGeometry(5, 16, 16);
const attlerockMat = new THREE.MeshStandardMaterial({ color: 0x888888 }); // 灰色
const attlerock = new THREE.Mesh(attlerockGeo, attlerockMat);
attlerock.castShadow = true; 
attlerock.receiveShadow = true;

// 创建卫星轨道枢轴
const attlerockPivot = new THREE.Object3D();
timber.mesh.add(attlerockPivot); // 将卫星枢轴添加到行星
attlerock.position.x = 30;       // 卫星到行星的距离
attlerockPivot.add(attlerock);
timber.moons.push({ mesh: attlerock, pivot: attlerockPivot, speed: 1.5 });

// 碎空星 (Brittle Hollow) - 破碎的星球，核心是黑洞
const brittle = createPlanet(
    "碎空星 (Brittle Hollow)", 
    18,       // 半径
    0x444499, // 蓝色
    300,      // 轨道半径
    0.35,     // 公转速度
    "一颗破碎的星球，核心是一个黑洞。"
);

// 碎空星的卫星：火山卫星 (Hollow's Lantern)
const lanternGeo = new THREE.SphereGeometry(4, 16, 16);
const lanternMat = new THREE.MeshStandardMaterial({ 
    color: 0xff3333,    // 红色
    emissive: 0x550000  // 自发光颜色
});
const lantern = new THREE.Mesh(lanternGeo, lanternMat);
const lanternPivot = new THREE.Object3D();
brittle.mesh.add(lanternPivot);
lantern.position.x = 35;
lanternPivot.add(lantern);
brittle.moons.push({ mesh: lantern, pivot: lanternPivot, speed: 2.0 });

// 深巨星 (Giant's Deep) - 巨大的海洋星球
const giant = createPlanet(
    "深巨星 (Giant's Deep)", 
    32,       // 半径（最大的行星）
    0x22aa88, // 青绿色
    450,      // 轨道半径
    0.2,      // 公转速度
    "巨大的气态行星，表面覆盖着海洋和风暴。"
);
// 后续可添加透明层或云层效果

// 黑棘星 (Dark Bramble) - 神秘的荆棘星球
const bramble = createPlanet(
    "黑棘星 (Dark Bramble)", 
    34,       // 半径
    0x776655, // 暗褐色
    600,      // 轨道半径（最远的行星）
    0.12,     // 公转速度（最慢）
    "充满了神秘迷雾和荆棘的破碎星球。"
);

// ------------------------------------------
// 5. 闯入者 (Interloper) - 椭圆轨道的彗星
// ------------------------------------------

// 彗星本体
const interloperGeo = new THREE.SphereGeometry(6, 16, 16);
const interloperMat = new THREE.MeshStandardMaterial({ 
    color: 0xaaddff,   // 淡蓝色（冰彗星）
    roughness: 0.4     // 较光滑
});
const interloperMesh = new THREE.Mesh(interloperGeo, interloperMat);
interloperMesh.castShadow = true;
scene.add(interloperMesh);

// 彗星尾巴（圆锥形）
// ConeGeometry: 尖端默认在+Y，底部在-Y
const tailGeo = new THREE.ConeGeometry(4, 40, 32, 1, true);
const tailMat = new THREE.MeshBasicMaterial({ 
    color: 0xaaddff,       // 淡蓝色
    transparent: true, 
    opacity: 0.2,          // 半透明
    side: THREE.DoubleSide // 双面渲染
});
const tailMesh = new THREE.Mesh(tailGeo, tailMat);

// 设置尾巴方向：
// lookAt(0,0,0)使+Z指向太阳
// 我们要让尾巴的尖端指向太阳方向（+Z），底部背向太阳（-Z）
// 旋转-90度(X轴)：使尖端(+Y)指向+Z方向
tailMesh.rotation.x = -Math.PI / 2; 
tailMesh.position.z = -20; // 尾巴尖端在彗星前方（朝向太阳）
interloperMesh.add(tailMesh);

// Interloper Orbit (Elliptical)
const interloperData = {
    mesh: interloperMesh,
    a: 350, // Semi-major
    b: 196,  // Semi-minor (Increased to ensure safe perihelion with correct focus)
    angle: Math.PI, // Start at perihelion
    speed: 0.4,
    rotation: Math.PI / 3, 
    // c = sqrt(a^2 - b^2) = sqrt(350^2 - 196^2) ≈ 290
    c: 290, // Focus offset (Sun at focus)
    inclination: 0, // Flattened
    type: 'comet',
    radius: 6,
    name: "闯入者 (The Interloper)",
    desc: "一颗由冰构成的彗星，拥有极高偏心率的轨道。",
    trail: createTrailMesh(0xaaddff)  // 淡蓝色轨迹
};
celestialBodies.push(interloperData);

// 已移除静态彗星轨道线（改用动态轨迹）


// ============================================
// 程序化纹理生成
// ============================================

/**
 * 创建太阳光晕纹理
 * 使用Canvas程序化生成径向渐变的光晕效果
 * @returns {THREE.CanvasTexture} 光晕纹理
 */
function createGlowTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 64; 
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    
    // 创建径向渐变（从中心向外）
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');     // 中心：纯白
    gradient.addColorStop(0.2, 'rgba(255, 200, 100, 0.8)'); // 内圈：暖黄
    gradient.addColorStop(0.5, 'rgba(255, 100, 0, 0.3)');   // 中圈：橙色
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');           // 边缘：透明
    
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
    
    const texture = new THREE.CanvasTexture(canvas);
    return texture;
}


// ============================================
// 交互逻辑
// ============================================

// 当前锁定的天体（相机跟踪目标）
let lockedBody = null;
// 是否需要缩放相机的标志
let needsZoom = false;

// 获取UI元素引用
const infoPanel = document.getElementById('info-panel');  // 信息面板
const infoTitle = document.getElementById('info-title');  // 天体名称
const infoDesc = document.getElementById('info-desc');    // 天体描述

// 绑定鼠标事件
window.addEventListener('click', onMouseClick, false);
window.addEventListener('mousemove', onMouseMove, false);

/**
 * 鼠标移动事件处理
 * 更新鼠标在归一化设备坐标系中的位置
 */
function onMouseMove(event) {
    // 将屏幕坐标转换为归一化设备坐标 (-1 到 +1)
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
}

/**
 * 鼠标点击事件处理
 * 检测点击了哪个天体，并锁定相机跟踪
 */
function onMouseClick(event) {
    // 从相机发射射线
    raycaster.setFromCamera(mouse, camera);

    // 收集所有可交互的天体网格
    const interactables = [];
    celestialBodies.forEach(body => {
        if (body.type === 'planet' || body.type === 'comet') {
            interactables.push(body.mesh);  // 行星和彗星直接使用mesh
        } else if (body.type === 'barycenter' || body.type === 'part_of_group') {
            if (body.realMesh) interactables.push(body.realMesh);  // 双星系统使用realMesh
        }
        else if (body.type === 'star') {
            interactables.push(body.mesh);  // 太阳使用mesh
        }
    });

    // 执行射线检测
    const intersects = raycaster.intersectObjects(interactables);

    if (intersects.length > 0) {
        const targetMesh = intersects[0].object;  // 获取第一个相交的物体
        
        // 查找对应的天体数据
        let targetBody = celestialBodies.find(b => b.mesh === targetMesh || b.realMesh === targetMesh);
        
        if (targetBody) {
            lockedBody = targetBody;   // 锁定目标
            needsZoom = true;          // 触发缩放
            
            // 更新UI显示
            infoTitle.textContent = targetBody.name;
            infoDesc.textContent = targetBody.desc || "未知天体";
            infoPanel.style.display = 'block';
        }
    } else {
        // 点击空白区域时的处理（可选：取消锁定）
        // lockedBody = null;
        // infoPanel.style.display = 'none';
    }
}

// ============================================
// 窗口调整处理
// ============================================

window.addEventListener('resize', () => {
    // 更新相机宽高比
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    // 更新渲染器尺寸
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// 隐藏加载提示
document.getElementById('loading').style.display = 'none';

// ============================================
// 动画循环 - 游戏主循环
// ============================================

const clock = new THREE.Clock(); // 时钟，用于计算帧时间

/**
 * 动画循环函数
 * 每帧执行一次，更新所有天体的位置和渲染场景
 */
function animate() {
    requestAnimationFrame(animate); // 请求下一帧动画

    const delta = clock.getDelta();       // 获取上一帧到现在的时间差（秒）
    const time = clock.getElapsedTime();  // 获取总已过时间

    // ------------------------------------------
    // 1. 更新天体运动
    // ------------------------------------------
    celestialBodies.forEach(body => {
        if (body.type === 'planet') {
            // 行星公转：旋转轨道枢轴
            body.pivot.rotation.y += body.speed * delta;
            // 行星自转
            body.mesh.rotation.y += delta * 0.5;
            
            // 更新卫星运动
            body.moons.forEach(moon => {
                moon.pivot.rotation.y += moon.speed * delta;
            });
        }
        else if (body.type === 'barycenter') {
            // 双星系统公转
            body.pivot.rotation.y += body.speed * delta;
            // 双星互绕
            body.mesh.rotation.y += body.localSpeed * delta;
        }
        else if (body.type === 'comet') {
            // 彗星椭圆轨道运动
            // 计算当前到太阳的距离，用于调整速度（开普勒定律近似）
            const r = Math.sqrt(
                Math.pow(Math.cos(body.angle) * body.a, 2) + 
                Math.pow(Math.sin(body.angle) * body.b, 2)
            );
            const speedFactor = 100 / (r + 10); // 离太阳越近速度越快
            body.angle += body.speed * delta * 0.5 * speedFactor;

            // 计算彗星在椭圆轨道上的位置
            // 椭圆中心偏移 c，使太阳位于焦点
            // 为了防止轨道穿过太阳，我们确保彗星始终在太阳外部
            const cx = Math.cos(body.angle) * body.a - body.c;  // 减去焦点偏移，使太阳在焦点
            const cz = Math.sin(body.angle) * body.b;

            // Apply Inclination
            const inc = 0; // Flattened
            const y = cz * Math.sin(inc);
            const cz_tilted = cz * Math.cos(inc);
            
            // 应用轨道旋转
            const rx = cx * Math.cos(body.rotation) - cz_tilted * Math.sin(body.rotation);
            const rz = cx * Math.sin(body.rotation) + cz_tilted * Math.cos(body.rotation);
            
            body.mesh.position.set(rx, y, rz);
            
            // 让彗星始终朝向太阳（尾巴背向太阳）
            body.mesh.lookAt(0, 0, 0);
        }
        else if (body.type === 'star') {
            // 太阳缓慢自转
            body.mesh.rotation.y += delta * 0.05;
        }
        
        // 更新天体的动态轨迹（在位置更新后执行）
        if (body.trail) {
             updateTrail(body, body.trail);
        }
    });

    // ------------------------------------------
    // 2. 相机跟踪逻辑
    // ------------------------------------------
    if (lockedBody) {
        // 获取目标天体的世界坐标
        const targetPos = new THREE.Vector3();
        
        // 根据天体类型获取位置
        if (lockedBody.type === 'planet' || lockedBody.type === 'star') {
            lockedBody.mesh.getWorldPosition(targetPos);
        } else if (lockedBody.type === 'barycenter') {
            lockedBody.mesh.getWorldPosition(targetPos); 
        } else if (lockedBody.type === 'comet') {
            lockedBody.mesh.getWorldPosition(targetPos);
        } else {
            lockedBody.mesh.getWorldPosition(targetPos);
        }

        // 平滑地将控制器目标移向天体
        controls.target.lerp(targetPos, 0.1);
        
        // 相机缩放逻辑
        if (needsZoom) {
            const currentPos = camera.position;
            
            // 计算理想观察距离（天体半径的4倍，最小50）
            const r = lockedBody.radius || 20;
            const desiredDist = Math.max(r * 4.0, 50); 
            
            // 获取当前距离
            const currentDist = currentPos.distanceTo(controls.target);
            
            // 检查是否已达到目标距离
            if (Math.abs(currentDist - desiredDist) < 1.0) {
                needsZoom = false; // 缩放完成
            } else {
                // 沿视角方向平滑移动相机
                const direction = new THREE.Vector3().subVectors(currentPos, controls.target).normalize();
                const newDist = THREE.MathUtils.lerp(currentDist, desiredDist, 0.05);
                
                camera.position.copy(controls.target).add(direction.multiplyScalar(newDist));
            }
        }
    }

    // 更新轨道控制器
    controls.update();
    // 渲染场景
    renderer.render(scene, camera);
}

// 启动动画循环
animate();