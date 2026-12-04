import browser from "webextension-polyfill";
import { VNC_CHECK, VNC_CONNECT } from './utils/vnc';
const NATIVE_HOST_NAME = 'com.realvnc.vncviewer';

console.log("Hello from the background!");

// 快捷键（Alt+Shift+Z，macOS Command+Shift+Z）切换当前页面的 Copilot 面板
// 使用 commands 而非页面 keydown，浏览器地址栏获得焦点时同样生效
browser.commands.onCommand.addListener(async (command) => {
  if (command !== 'toggle-copilot') return;
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;
  try {
    await browser.tabs.sendMessage(tab.id, { type: 'toggleCopilot' }, { frameId: 0 });
  } catch {
    // 页面未注入内容脚本（如浏览器内置页面）时忽略
  }
});

browser.runtime.onInstalled.addListener((details) => {
  console.log("Extension installed:", details);
});

// Handle cross-origin requests
browser.runtime.onMessage.addListener((request, sender, sendResponse) => {
  // 内容脚本启动时询问快捷键是否已被浏览器成功注册（空字符串表示未注册）
  if (request.type === 'getToggleShortcut') {
    return browser.commands.getAll().then((commands) => {
      const command = commands.find((item) => item.name === 'toggle-copilot');
      return { shortcut: command?.shortcut || '' };
    });
  }

  if (request.type === 'apiRequest') {
    console.log('Received cross-origin API request:', request.url, request.method);
    
    const fetchOptions: any = {
      method: request.method || 'GET',
      headers: request.headers || {},
      credentials: request.credentials
    };
    
    // If it's a POST/PUT/PATCH request and has body data, add body
    if (request.body && ['POST', 'PUT', 'PATCH'].includes(request.method)) {
      fetchOptions.body = request.body;
    }
    
    console.log('Sending API fetch request:', request.url, request.method);

    let isOk = false;
    let code = 100;
    
    fetch(request.url, fetchOptions)
    .then(response => {
      isOk = response.ok;
      code = response.status;
      return response.json();
    })
    .then(data => {
      if(data.code && data.code != 200){
        throw new Error(data.message);
      }
      if(!isOk){
        throw new Error(`HTTP error! status: ${code}`);
      }

      console.log('Request successful:', data);
      // @ts-ignore
      sendResponse({ success: true, data });
    })
    .catch(error => {
      console.error('Request failed:', error);
      // @ts-ignore
      sendResponse({ success: false, error: error.message });
    });
    
    return true; // Keep message channel open for async response
  }else if(request.type === VNC_CONNECT){
    /**
     * Parameters received:
     * @param {Object} request - Request object containing hostInfo
     * @param {Object} request.hostInfo - VNC connection information
     * @param {string} request.hostInfo.host - VNC server hostname or IP address
     * @param {number} request.hostInfo.port - VNC server port number
     * @param {string} request.hostInfo.username - VNC username
     * @param {string} request.hostInfo.password - VNC password
     * @param {string} request.hostInfo.displayName - Connection display name
     * @param {string} request.hostInfo.encryption - Encryption type (e.g., TLS)
     * @param {string} request.hostInfo.quality - Image quality (e.g., High)
     * @param {string} request.hostInfo.scaling - Scaling mode (e.g., Auto)
     */

    console.log('Received vncConnect request');
    
    // Generate SVN file
    const svnContent = generateSVNFile(request.hostInfo || {});
    // Use temporary directory to generate SVN file, avoid hardcoded paths
    const svnFilePath = generateTempSVNFilePath();
    
    // Call RealVNC
    launchRealVNC(svnFilePath, svnContent)
    // @ts-ignore
      .then(result => { sendResponse({ success: true, result }) } )
    // @ts-ignore
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true; // Keep the message channel open for async response
  }else if(request.type === VNC_CHECK){
    // 经 native host 检测本机是否安装 RealVNC Viewer（复用 check_vnc action）
    checkRealVNC()
    // @ts-ignore
      .then(result => sendResponse({
        success: true,
        installed: result.success === true,
        vncPath: result.vnc_path,
        error: result.success === true ? undefined : result.error,
      }))
      // @ts-ignore
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true; // Keep the message channel open for async response
  }
});

// Function to launch RealVNC through native messaging
async function launchRealVNC(connectionFile = '', svnContent = '') {
  return new Promise((resolve, reject) => {
    const port = browser.runtime.connectNative(NATIVE_HOST_NAME);
    
    port.onMessage.addListener((response) => {
      if (response.success) {
        resolve(response);
      } else {
        reject(new Error(response.error || 'Failed to launch RealVNC'));
      }
      port.disconnect();
    });
    
    port.onDisconnect.addListener(() => {
      if (browser.runtime.lastError) {
        reject(new Error(browser.runtime.lastError.message));
      }
    });
    
    console.log('Launching RealVNC through native host');
    // Send launch command to native host
    port.postMessage({
      action: 'launch',
      connectionFile: connectionFile,
      svnContent: svnContent
    });
  });
}

// Function to check whether RealVNC Viewer is installed through native messaging
async function checkRealVNC(): Promise<Record<string, any>> {
  return new Promise((resolve, reject) => {
    const port = browser.runtime.connectNative(NATIVE_HOST_NAME);

    port.onMessage.addListener((response) => {
      resolve(response);
      port.disconnect();
    });

    port.onDisconnect.addListener(() => {
      if (browser.runtime.lastError) {
        reject(new Error(browser.runtime.lastError.message));
      }
    });

    // Reuse the native host's check_vnc action (checks default RealVNC install paths)
    port.postMessage({ action: 'check_vnc' });
  });
}

// Generate SVN file content
function generateSVNFile(hostInfo: any): string {
  const {
    host = 'localhost',
    port = 5900,
    username = '',
    password = '',
    displayName = 'VNC Connection',
    encryption = 'TLS',
    quality = 'High',
    scaling = 'Auto'
  } = hostInfo;
  
  const svnContent = `[connection]
host=${host}
port=${port}
username=${username}
password=${password}
encryption=${encryption}
quality=${quality}
scaling=${scaling}

[options]
display_name=${displayName}
auto_scale=true
full_screen=false
view_only=false
shared=true

[security]
verify_certificates=true
allow_unsupported_encodings=false`;
  
  return svnContent;
}

// Generate temporary SVN file path
function generateTempSVNFilePath(): string {
  // Use timestamp and random number to ensure file uniqueness
  const timestamp = Date.now();
  const random = Math.floor(Math.random() * 10000);
  const filename = `vnc_connection_${timestamp}_${random}.svn`;
  
  // Best solution: use relative path, let Python script handle path resolution
  // Python script will create temp folder in its own directory
  return `temp\\${filename}`;
}
