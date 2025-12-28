/**
 * 统一的对话框工具函数集
 * 用于替代浏览器原生的 alert, confirm, prompt 等弹窗
 */

// 显示确认对话框
function showConfirmDialog(title, message, confirmText = '确认', cancelText = '取消') {
    return new Promise((resolve) => {
        const modal = document.createElement('div');
        modal.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0,0,0,0.5);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 2000;
        `;
        
        const content = document.createElement('div');
        content.style.cssText = `
            background: white;
            border-radius: 15px;
            padding: 30px;
            max-width: 500px;
            width: 90%;
            box-shadow: 0 10px 40px rgba(0,0,0,0.3);
        `;
        
        const titleEl = document.createElement('h2');
        titleEl.textContent = title;
        titleEl.style.cssText = 'color: #2c3e50; margin-bottom: 15px; font-size: 1.2rem; text-align: center;';
        content.appendChild(titleEl);
        
        const messageEl = document.createElement('p');
        messageEl.textContent = message;
        messageEl.style.cssText = 'color: #666; margin-bottom: 25px; text-align: center; line-height: 1.6;';
        content.appendChild(messageEl);
        
        // 按钮容器
        const buttonContainer = document.createElement('div');
        buttonContainer.style.cssText = 'display: flex; gap: 10px; justify-content: center;';
        
        const cancelBtn = document.createElement('button');
        cancelBtn.textContent = cancelText;
        cancelBtn.style.cssText = `
            padding: 10px 20px;
            border: 2px solid #bdc3c7;
            background: white;
            color: #666;
            border-radius: 8px;
            cursor: pointer;
            font-weight: 600;
            font-size: 0.95rem;
        `;
        cancelBtn.onmouseover = () => cancelBtn.style.background = '#ecf0f1';
        cancelBtn.onmouseout = () => cancelBtn.style.background = 'white';
        cancelBtn.onclick = () => {
            modal.remove();
            resolve(false);
        };
        
        const confirmBtn = document.createElement('button');
        confirmBtn.textContent = confirmText;
        confirmBtn.style.cssText = `
            padding: 10px 20px;
            background: linear-gradient(135deg, #3498db 0%, #2980b9 100%);
            color: white;
            border: none;
            border-radius: 8px;
            cursor: pointer;
            font-weight: 600;
            font-size: 0.95rem;
        `;
        confirmBtn.onmouseover = () => confirmBtn.style.opacity = '0.9';
        confirmBtn.onmouseout = () => confirmBtn.style.opacity = '1';
        confirmBtn.onclick = () => {
            modal.remove();
            resolve(true);
        };
        
        buttonContainer.appendChild(cancelBtn);
        buttonContainer.appendChild(confirmBtn);
        content.appendChild(buttonContainer);
        
        modal.appendChild(content);
        document.body.appendChild(modal);
        
        // 防止关闭时事件冒泡
        modal.onclick = (e) => {
            if (e.target === modal) {
                modal.remove();
                resolve(false);
            }
        };
    });
}

// 显示输入对话框
function showPromptDialog(title, message, defaultValue = '', inputPlaceholder = '', inputType = 'text') {
    return new Promise((resolve) => {
        const modal = document.createElement('div');
        modal.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0,0,0,0.5);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 2000;
        `;
        
        const content = document.createElement('div');
        content.style.cssText = `
            background: white;
            border-radius: 15px;
            padding: 30px;
            max-width: 500px;
            width: 90%;
            box-shadow: 0 10px 40px rgba(0,0,0,0.3);
        `;
        
        const titleEl = document.createElement('h2');
        titleEl.textContent = title;
        titleEl.style.cssText = 'color: #2c3e50; margin-bottom: 15px; font-size: 1.2rem; text-align: center;';
        content.appendChild(titleEl);
        
        const messageEl = document.createElement('p');
        messageEl.textContent = message;
        messageEl.style.cssText = 'color: #666; margin-bottom: 15px; text-align: center; line-height: 1.6;';
        content.appendChild(messageEl);
        
        // 输入框容器
        const inputContainer = document.createElement('div');
        inputContainer.style.cssText = 'margin-bottom: 25px;';
        
        const input = document.createElement('textarea');
        input.value = defaultValue;
        input.placeholder = inputPlaceholder;
        input.style.cssText = `
            width: 100%;
            padding: 12px;
            border: 2px solid #bdc3c7;
            border-radius: 8px;
            font-family: inherit;
            font-size: 0.95rem;
            resize: vertical;
            min-height: 100px;
            box-sizing: border-box;
        `;
        inputContainer.appendChild(input);
        content.appendChild(inputContainer);
        
        // 按钮容器
        const buttonContainer = document.createElement('div');
        buttonContainer.style.cssText = 'display: flex; gap: 10px; justify-content: center;';
        
        const cancelBtn = document.createElement('button');
        cancelBtn.textContent = '取消';
        cancelBtn.style.cssText = `
            padding: 10px 20px;
            border: 2px solid #bdc3c7;
            background: white;
            color: #666;
            border-radius: 8px;
            cursor: pointer;
            font-weight: 600;
            font-size: 0.95rem;
        `;
        cancelBtn.onmouseover = () => cancelBtn.style.background = '#ecf0f1';
        cancelBtn.onmouseout = () => cancelBtn.style.background = 'white';
        cancelBtn.onclick = () => {
            modal.remove();
            resolve(null);
        };
        
        const confirmBtn = document.createElement('button');
        confirmBtn.textContent = '确认';
        confirmBtn.style.cssText = `
            padding: 10px 20px;
            background: linear-gradient(135deg, #2ecc71 0%, #27ae60 100%);
            color: white;
            border: none;
            border-radius: 8px;
            cursor: pointer;
            font-weight: 600;
            font-size: 0.95rem;
        `;
        confirmBtn.onmouseover = () => confirmBtn.style.opacity = '0.9';
        confirmBtn.onmouseout = () => confirmBtn.style.opacity = '1';
        confirmBtn.onclick = () => {
            const value = input.value;
            modal.remove();
            resolve(value);
        };
        
        buttonContainer.appendChild(cancelBtn);
        buttonContainer.appendChild(confirmBtn);
        content.appendChild(buttonContainer);
        
        modal.appendChild(content);
        document.body.appendChild(modal);
        
        // 自动获得焦点
        setTimeout(() => input.focus(), 100);
        
        // 防止关闭时事件冒泡
        modal.onclick = (e) => {
            if (e.target === modal) {
                modal.remove();
                resolve(null);
            }
        };
    });
}

// 显示提示对话框（仅显示信息，无输入）
function showAlertDialog(title, message, buttonText = '确认') {
    return new Promise((resolve) => {
        const modal = document.createElement('div');
        modal.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0,0,0,0.5);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 2000;
        `;
        
        const content = document.createElement('div');
        content.style.cssText = `
            background: white;
            border-radius: 15px;
            padding: 30px;
            max-width: 500px;
            width: 90%;
            box-shadow: 0 10px 40px rgba(0,0,0,0.3);
        `;
        
        const titleEl = document.createElement('h2');
        titleEl.textContent = title;
        titleEl.style.cssText = 'color: #2c3e50; margin-bottom: 15px; font-size: 1.2rem; text-align: center;';
        content.appendChild(titleEl);
        
        const messageEl = document.createElement('p');
        messageEl.textContent = message;
        messageEl.style.cssText = 'color: #666; margin-bottom: 25px; text-align: center; line-height: 1.6;';
        content.appendChild(messageEl);
        
        const button = document.createElement('button');
        button.textContent = buttonText;
        button.style.cssText = `
            width: 100%;
            padding: 12px;
            background: linear-gradient(135deg, #3498db 0%, #2980b9 100%);
            color: white;
            border: none;
            border-radius: 8px;
            cursor: pointer;
            font-weight: 600;
            font-size: 0.95rem;
        `;
        button.onmouseover = () => button.style.opacity = '0.9';
        button.onmouseout = () => button.style.opacity = '1';
        button.onclick = () => {
            modal.remove();
            resolve(true);
        };
        
        content.appendChild(button);
        
        modal.appendChild(content);
        document.body.appendChild(modal);
        
        // 防止关闭时事件冒泡
        modal.onclick = (e) => {
            if (e.target === modal) {
                modal.remove();
                resolve(true);
            }
        };
    });
}

// 导出函数供其他模块使用
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        showConfirmDialog,
        showPromptDialog,
        showAlertDialog
    };
}
