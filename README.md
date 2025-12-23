# Gmail Multi-Account Reader

一个Firefox浏览器扩展，用于管理多个Gmail账户并高效查看邮件。

## 功能特点

- **多账户支持**: 添加和管理多个Gmail账户
- **未读邮件徽章**: 扩展图标显示未读邮件数量
- **深色主题**: 类似AdGuard的深色界面设计
- **快速查看**: 点击邮件直接跳转到Gmail查看
- **自动刷新**: 每5分钟自动检查新邮件
- **轻量级**: 简洁的界面，专注于邮件阅读

## 安装步骤

### 1. 安装依赖

```bash
npm install
```

### 2. 获取Google API凭据

1. 访问 [Google Cloud Console](https://console.cloud.google.com/)
2. 创建一个新项目
3. 启用Gmail API
4. 创建OAuth 2.0凭据
5. 将凭据信息填入 `background/background.js`

### 3. 配置扩展

编辑 `background/background.js`，替换以下内容：

```javascript
const CLIENT_ID = 'YOUR_CLIENT_ID.apps.googleusercontent.com';
const CLIENT_SECRET = 'YOUR_CLIENT_SECRET';
```

### 4. 加载扩展到Firefox

1. 打开Firefox
2. 访问 `about:debugging`
3. 点击"此Firefox"
4. 点击"临时载入附加组件"
5. 选择项目中的 `manifest.json` 文件

## 使用方法

### 添加账户

1. 点击扩展图标打开弹出窗口
2. 点击右上角的 `+` 按钮
3. 在弹出的Google授权页面中登录你的Gmail账户
4. 授权后，账户将被添加到扩展中

### 切换账户

- 点击顶部工具栏的切换账户按钮
- 从下拉菜单中选择要查看的账户

### 刷新邮件

- 点击刷新按钮手动刷新邮件列表
- 扩展每5分钟会自动检查新邮件

### 查看邮件

- 点击邮件列表中的任意邮件
- 会在新标签页中打开Gmail中的该邮件
- 未读邮件点击后自动标记为已读

## 项目结构

```
gmail/
├── manifest.json         # 扩展配置文件
├── package.json          # 项目依赖
├── popup/               # 弹出窗口
│   ├── popup.html      # HTML结构
│   ├── popup.css       # 深色主题样式
│   └── popup.js        # 界面逻辑
├── background/          # 后台脚本
│   └── background.js   # Gmail API集成
└── icons/              # 图标资源
```

## 开发

### 构建扩展

```bash
npm run build
```

### 代码检查

```bash
npm run lint
```

### 测试扩展

```bash
npm start
```

## API权限

扩展需要以下权限：

- `storage`: 存储账户和邮件数据
- `identity`: Google OAuth认证
- `alarms`: 定期检查新邮件
- `https://www.googleapis.com/*`: 访问Gmail API
- `https://accounts.google.com/*`: Google OAuth
- `https://mail.google.com/*`: 打开Gmail

## 注意事项

1. **Google Cloud项目配置**: 确保在Google Cloud Console中正确配置OAuth同意屏幕
2. **扩展ID**: 在开发模式下，Firefox会为扩展分配临时ID
3. **权限**: 扩展仅请求读取邮件的权限，不会发送或删除邮件
4. **数据存储**: 所有数据存储在本地，不会上传到任何服务器

## 安全性

- 访问令牌存储在本地浏览器存储中
- 仅使用Google官方OAuth 2.0认证流程
- 不收集或传输任何用户数据

## 许可证

MIT License
