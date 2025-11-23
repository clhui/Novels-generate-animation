# ComfyUI API 接口文档

> 基于ComfyUI服务器源码分析，包含HTTP API和WebSocket接口的完整参考。

**目录**
- [基础信息](#基础信息)
- [认证与安全](#认证与安全)
- [工作流执行](#工作流执行)
- [历史记录](#历史记录)
- [队列管理](#队列管理)
- [节点信息](#节点信息)
- [文件操作](#文件操作)
- [WebSocket实时通信](#websocket实时通信)
- [系统信息](#系统信息)
- [错误处理](#错误处理)

---

## 基础信息

**服务器地址**：`http://127.0.0.1:8188`

**API前缀**：支持 `/api/` 前缀和无前缀两种方式

**Content-Type**：`application/json`

**字符编码**：`utf-8`

---

## 认证与安全

### CORS支持

ComfyUI支持CORS跨域请求，可通过以下方式配置：

```
Access-Control-Allow-Origin: *
Access-Control-Allow-Methods: POST, GET, DELETE, PUT, OPTIONS
Access-Control-Allow-Headers: Content-Type, Authorization
Access-Control-Allow-Credentials: true
```

### 同源检查

- 本地回环地址（localhost, 127.0.0.1）需要Host和Origin匹配
- 防止CSRF攻击

---

## 工作流执行

### 1. 提交工作流

**端点**：`POST /prompt`

**描述**：向队列提交一个新的工作流任务

**请求头**：
```
Content-Type: application/json
```

**请求体**：
```json
{
  "prompt": {
    "1": {
      "inputs": {
        "text": "a beautiful landscape"
      },
      "class_type": "CLIPTextEncode(prompt)"
    },
    "2": {
      "inputs": {
        "guidance_scale": 7.5,
        "negative": "ugly, blurry"
      },
      "class_type": "CLIPTextEncode(negative)"
    }
  },
  "client_id": "client-123",
  "number": 0,
  "front": false,
  "extra_data": {
    "custom_field": "value"
  }
}
```

**参数说明**：
| 参数 | 类型 | 必需 | 说明 |
|------|------|------|------|
| prompt | Object | ✓ | 工作流定义，节点ID映射到节点配置 |
| client_id | String | ✗ | 客户端标识，用于WebSocket通信 |
| number | Number | ✗ | 任务序号 |
| front | Boolean | ✗ | 是否插入队列前面（默认false） |
| extra_data | Object | ✗ | 额外数据，如创建时间 |
| prompt_id | String | ✗ | 自定义的prompt ID，否则自动生成UUID |
| partial_execution_targets | Array | ✗ | 部分执行目标节点ID列表 |

**响应**：
```json
{
  "prompt_id": "a1b2c3d4-e5f6-47g8-h9i0-j1k2l3m4n5o6",
  "number": 42,
  "node_errors": {}
}
```

**响应说明**：
| 字段 | 类型 | 说明 |
|------|------|------|
| prompt_id | String | 提交的工作流ID |
| number | Number | 分配的任务序号 |
| node_errors | Object | 节点验证错误（为空表示通过） |

**错误响应**（400）：
```json
{
  "error": "Invalid prompt",
  "node_errors": {
    "1": "CLIPTextEncode not found"
  }
}
```

---

## 历史记录

### 1. 获取所有历史记录

**端点**：`GET /history`

**描述**：获取执行过的工作流历史记录列表

**查询参数**：
| 参数 | 类型 | 说明 |
|------|------|------|
| max_items | Number | 返回最多条数 |
| offset | Number | 偏移量，-1表示最后一条 |

**请求示例**：
```
GET /history?max_items=10&offset=0
```

**响应**：
```json
{
  "a1b2c3d4-e5f6-47g8-h9i0-j1k2l3m4n5o6": {
    "prompt": [1, "positive prompt", {...}],
    "outputs": {
      "0": {
        "images": [
          {"filename": "image_001.png", "subfolder": "", "type": "output"}
        ]
      }
    },
    "status": {
      "status_str": "success",
      "completed": true,
      "messages": []
    }
  }
}
```

### 2. 获取单个历史记录

**端点**：`GET /history/{prompt_id}`

**描述**：获取指定prompt_id的详细历史记录

**路径参数**：
| 参数 | 类型 | 说明 |
|------|------|------|
| prompt_id | String | 工作流的prompt ID |

**请求示例**：
```
GET /history/a1b2c3d4-e5f6-47g8-h9i0-j1k2l3m4n5o6
```

**响应**：
```json
{
  "a1b2c3d4-e5f6-47g8-h9i0-j1k2l3m4n5o6": {
    "prompt": [
      {
        "class_type": "CLIPTextEncode(prompt)",
        "inputs": {
          "text": "a beautiful landscape"
        }
      }
    ],
    "outputs": {
      "4": {
        "images": [
          {
            "filename": "output_001.png",
            "subfolder": "",
            "type": "output"
          }
        ]
      }
    },
    "status": {
      "status_str": "success",
      "completed": true,
      "messages": []
    }
  }
}
```

### 3. 清空历史记录

**端点**：`POST /history`

**描述**：管理历史记录（清空或删除特定项）

**请求体**：
```json
{
  "clear": true
}
```

或删除特定项：
```json
{
  "delete": ["prompt_id_1", "prompt_id_2"]
}
```

**响应**：
```
HTTP 200 OK
```

---

## 队列管理

### 1. 获取当前队列

**端点**：`GET /queue`

**描述**：获取当前执行队列的状态

**响应**：
```json
{
  "queue_running": [
    [0, "prompt_id_1", {...}, {...}, [1,2,3]]
  ],
  "queue_pending": [
    [1, "prompt_id_2", {...}, {...}, [4,5,6]],
    [2, "prompt_id_3", {...}, {...}, [7,8,9]]
  ]
}
```

**字段说明**：
- `queue_running`：当前正在执行的任务
- `queue_pending`：等待执行的任务
- 每项结构：`[number, prompt_id, prompt, extra_data, outputs_to_execute]`

### 2. 管理队列

**端点**：`POST /queue`

**描述**：清空队列或删除特定任务

**请求体** - 清空队列：
```json
{
  "clear": true
}
```

**请求体** - 删除特定任务：
```json
{
  "delete": ["prompt_id_1"]
}
```

**响应**：
```
HTTP 200 OK
```

### 3. 中断执行

**端点**：`POST /interrupt`

**描述**：中断当前或指定的工作流执行

**请求体** - 中断指定任务：
```json
{
  "prompt_id": "a1b2c3d4-e5f6-47g8-h9i0-j1k2l3m4n5o6"
}
```

**请求体** - 全局中断：
```json
{}
```

**响应**：
```
HTTP 200 OK
```

### 4. 内存管理

**端点**：`POST /free`

**描述**：释放内存，卸载模型或清空缓存

**请求体**：
```json
{
  "unload_models": true,
  "free_memory": true
}
```

**参数说明**：
| 参数 | 类型 | 说明 |
|------|------|------|
| unload_models | Boolean | 是否卸载已加载的模型 |
| free_memory | Boolean | 是否清空缓存 |

**响应**：
```
HTTP 200 OK
```

---

## 节点信息

### 1. 获取所有节点信息

**端点**：`GET /object_info`

**描述**：获取所有可用节点的详细信息

**响应**：
```json
{
  "CLIPTextEncode(prompt)": {
    "name": "CLIPTextEncode(prompt)",
    "display_name": "CLIP Text Encode (Positive)",
    "description": "Encodes a prompt using CLIP tokenizer and model.",
    "category": "conditioning",
    "input": {
      "required": {
        "text": ["STRING", {"default": "", "multiline": true}],
        "clip": ["CLIP"]
      }
    },
    "input_order": {
      "required": ["text", "clip"]
    },
    "output": ["CONDITIONING"],
    "output_name": ["CONDITIONING"],
    "output_is_list": [false],
    "output_node": false,
    "deprecated": false
  },
  "KSampler": {
    "name": "KSampler",
    "display_name": "KSampler",
    "description": "执行采样步骤",
    "category": "sampling",
    "input": {
      "required": {
        "model": ["MODEL"],
        "positive": ["CONDITIONING"],
        "negative": ["CONDITIONING"],
        "latent_image": ["LATENT"],
        "seed": ["INT", {"default": 0, "min": 0, "max": 0xffffffff}],
        "steps": ["INT", {"default": 20, "min": 1, "max": 10000}],
        "cfg": ["FLOAT", {"default": 7.0, "min": 0.0, "max": 100.0}],
        "sampler_name": [
          ["euler", "euler_ancestral", "heun", "dpm_2", "dpm_2_ancestral",
           "lms", "dpm_fast", "dpm_adaptive", "dpmpp_2s_ancestral", "dpmpp_sde",
           "dpmpp_sde_gpu", "dpmpp_2m", "dpmpp_2m_sde", "dpmpp_2m_sde_gpu",
           "dpmpp_3m_sde", "dpmpp_3m_sde_gpu"]
        ],
        "scheduler": [
          ["normal", "karras", "exponential", "simple"]
        ],
        "denoise": ["FLOAT", {"default": 1.0, "min": 0.0, "max": 1.0}]
      }
    },
    "output": ["LATENT"],
    "output_name": ["LATENT"],
    "output_node": false
  }
}
```

**字段说明**：
| 字段 | 说明 |
|------|------|
| name | 节点类名 |
| display_name | 显示名称 |
| description | 节点描述 |
| category | 节点分类 |
| input | 输入参数定义（required必需，optional可选） |
| output | 输出类型 |
| output_node | 是否为输出节点 |
| deprecated | 是否已弃用 |

### 2. 获取单个节点信息

**端点**：`GET /object_info/{node_class}`

**描述**：获取指定节点类的详细信息

**路径参数**：
| 参数 | 类型 | 说明 |
|------|------|------|
| node_class | String | 节点类名，如 `CLIPTextEncode(prompt)` |

**请求示例**：
```
GET /object_info/KSampler
```

**响应**：同上面的单个节点信息

---

## 文件操作

### 1. 上传图像

**端点**：`POST /upload/image`

**描述**：上传图像文件到ComfyUI

**请求头**：
```
Content-Type: multipart/form-data
```

**请求参数**：
| 参数 | 类型 | 说明 |
|------|------|------|
| image | File | 图像文件 |
| type | String | 目录类型：input、temp、output（默认input） |
| subfolder | String | 子文件夹路径 |
| overwrite | String | 是否覆盖："true"、"1" 为覆盖 |

**请求示例**（curl）：
```bash
curl -X POST http://127.0.0.1:8188/upload/image \
  -F "image=@/path/to/image.png" \
  -F "type=input" \
  -F "subfolder=my_images"
```

**响应**：
```json
{
  "name": "image.png",
  "subfolder": "my_images",
  "type": "input"
}
```

### 2. 上传蒙版

**端点**：`POST /upload/mask`

**描述**：上传蒙版图像并合并到原始图像

**请求参数**：
| 参数 | 类型 | 说明 |
|------|------|------|
| image | File | 蒙版文件 |
| original_ref | JSON | 原始图像引用 |
| type | String | 目录类型 |
| subfolder | String | 子文件夹 |

**original_ref 结构**：
```json
{
  "filename": "original_image.png",
  "subfolder": "my_images",
  "type": "input"
}
```

**响应**：
```json
{
  "name": "original_image.png",
  "subfolder": "my_images",
  "type": "input"
}
```

### 3. 查看图像

**端点**：`GET /view`

**描述**：获取已生成或上传的图像

**查询参数**：
| 参数 | 类型 | 说明 |
|------|------|------|
| filename | String | ✓ 文件名 |
| type | String | 目录类型：input、output、temp（默认output） |
| subfolder | String | 子文件夹 |
| preview | String | 预览模式：webp、jpeg（可指定质量如 jpeg;75） |
| channel | String | 通道：rgba、rgb、a |

**请求示例**：
```
GET /view?filename=output_001.png&type=output&preview=webp;90
```

**响应**：
- 返回图像文件（二进制数据）
- Content-Type: image/png 或 image/webp 等

### 4. 获取模型列表

**端点**：`GET /models`

**描述**：获取所有可用模型类型

**响应**：
```json
["checkpoints", "diffusers", "embeddings", "loras", "vae", "clip"]
```

### 5. 获取指定类型模型

**端点**：`GET /models/{folder}`

**描述**：获取指定类型的模型文件列表

**路径参数**：
| 参数 | 类型 | 说明 |
|------|------|------|
| folder | String | 模型类型，如 checkpoints、loras 等 |

**请求示例**：
```
GET /models/checkpoints
```

**响应**：
```json
[
  "sd-v1-5.ckpt",
  "sd-xl-base-1.0.safetensors",
  "controlnet-canny.safetensors"
]
```

### 6. 获取嵌入模型

**端点**：`GET /embeddings`

**描述**：获取所有可用的嵌入模型

**响应**：
```json
[
  "neg_anime",
  "bad_quality",
  "watermark"
]
```

---

## 用户数据管理

### 1. 获取用户数据文件列表

**端点**：`GET /userdata`

**描述**：列出指定目录中的用户数据文件

**查询参数**：
| 参数 | 说明 |
|------|------|
| directory | 目录路径 |

**响应**：
```json
[
  "file1.json",
  "file2.txt"
]
```

### 2. 获取增强版用户数据列表

**端点**：`GET /v2/userdata`

**描述**：以结构化格式列出文件和目录

**响应**：
```json
{
  "files": [
    {"name": "file1.json", "size": 1024}
  ],
  "directories": ["subdir1", "subdir2"]
}
```

### 3. 获取用户数据文件

**端点**：`GET /userdata/{file}`

**描述**：获取特定的用户数据文件

**路径参数**：
| 参数 | 说明 |
|------|------|
| file | 文件路径 |

**响应**：文件内容（文本或二进制）

### 4. 上传或更新用户数据

**端点**：`POST /userdata/{file}`

**描述**：上传或更新用户数据文件

**请求体**：文件内容

**响应**：
```json
{"status": "success"}
```

### 5. 删除用户数据

**端点**：`DELETE /userdata/{file}`

**描述**：删除特定的用户数据文件

**响应**：
```json
{"status": "deleted"}
```

### 6. 移动或重命名文件

**端点**：`POST /userdata/{file}/move/{dest}`

**描述**：移动或重命名用户数据文件

**路径参数**：
| 参数 | 说明 |
|------|------|
| file | 源文件路径 |
| dest | 目标路径 |

**响应**：
```json
{"status": "moved"}
```

---

## 多用户管理

### 1. 获取用户信息

**端点**：`GET /users`

**描述**：获取用户信息（仅多用户模式）

**响应**：
```json
{
  "users": [
    {"id": "user1", "username": "admin"},
    {"id": "user2", "username": "guest"}
  ]
}
```

### 2. 创建新用户

**端点**：`POST /users`

**描述**：创建新用户（仅限多用户模式）

**请求体**：
```json
{
  "username": "newuser",
  "password": "password123"
}
```

**响应**：
```json
{"id": "user3", "username": "newuser"}
```

---

## 工作流模板

### 获取工作流模板

**端点**：`GET /workflow_templates`

**描述**：获取自定义节点模块及其关联的模板工作流

**响应**：
```json
{
  "module_name": {
    "templates": [
      {
        "name": "template_1",
        "workflow": {...}
      }
    ]
  }
}
```

---

### 连接

**WebSocket URL**：`ws://127.0.0.1:8188/ws?clientId=client-123`

**查询参数**：
| 参数 | 说明 |
|------|------|
| clientId | （可选）客户端ID，用于会话复用 |

### 消息格式

**发送消息**：
```json
{
  "type": "message_type",
  "data": {}
}
```

**接收消息**：
```json
{
  "type": "event_type",
  "data": {}
}
```

### 功能特性协商

**客户端发送**（连接后立即发送）：
```json
{
  "type": "feature_flags",
  "data": {
    "client_feature_1": true,
    "client_feature_2": false
  }
}
```

**服务器响应**：
```json
{
  "type": "feature_flags",
  "data": {
    "server_feature_1": true,
    "server_feature_2": false
  }
}
```

### 状态更新

**事件类型**：`status`

**服务器发送**：
```json
{
  "type": "status",
  "data": {
    "status": {
      "exec_info": {
        "queue_remaining": 5
      }
    },
    "sid": "client-session-id"
  }
}
```

### 执行进度

**事件类型**：`executing`

**服务器发送**（任务开始执行）：
```json
{
  "type": "executing",
  "data": {
    "node": "4"
  }
}
```

**服务器发送**（任务完成）：
```json
{
  "type": "executing",
  "data": {
    "node": null
  }
}
```

### 执行事件

**WebSocket 消息类型**（从官方文档）：

| 消息类型 | 说明 |
|---------|------|
| `status` | 整体系统状态更新 |
| `execution_start` | 当提示执行开始时 |
| `execution_cached` | 当使用缓存结果时 |
| `executing` | 节点执行期间的更新 |
| `progress` | 长时间运行操作的进度更新 |
| `executed` | 当节点完成执行时 |
| `execution_error` | 执行出错时 |
| `execution_complete` | 完整工作流执行完成 |
| `preview_image` | 图像预览（二进制事件ID: 1） |
| `text` | 文本输出（二进制事件ID: 6） |

**服务器发送**：
```json
{
  "type": "execution_complete",
  "data": {
    "prompt_id": "a1b2c3d4-e5f6-47g8-h9i0-j1k2l3m4n5o6",
    "outputs": {
      "4": {
        "images": [
          {"filename": "output_001.png", "subfolder": "", "type": "output"}
        ]
      }
    }
  }
}
```

### 执行错误

**事件类型**：`execution_error`

**服务器发送**：
```json
{
  "type": "execution_error",
  "data": {
    "prompt_id": "a1b2c3d4-e5f6-47g8-h9i0-j1k2l3m4n5o6",
    "node_id": "2",
    "exception_message": "CUDA out of memory",
    "exception_type": "RuntimeError",
    "traceback": "..."
  }
}
```

### 执行进度百分比

**事件类型**：`progress`

**服务器发送**：
```json
{
  "type": "progress",
  "data": {
    "value": 45,
    "max": 100
  }
}
```

### 二进制图像数据

**事件类型**：`preview_image` (1) 或 `preview_image_with_metadata` (2)

**服务器发送**（二进制）：
- 事件ID：1 或 2（4字节大端序）
- 图像格式：1=JPEG, 2=PNG（4字节大端序）
- 图像数据（PNG或JPEG）

### 文本输出

**事件类型**：`text` (6)

**服务器发送**（二进制）：
- 事件ID：6（4字节大端序）
- NodeID长度（4字节大端序）
- NodeID（UTF-8字符串）
- 文本内容（UTF-8字符串）

---

## 系统信息

### 1. 获取系统统计

**端点**：`GET /system_stats`

**描述**：获取系统和硬件信息

**响应**：
```json
{
  "system": {
    "os": "nt",
    "ram_total": 34359738368,
    "ram_free": 12884901888,
    "comfyui_version": "0.3.0",
    "required_frontend_version": "1.0.0",
    "installed_templates_version": "0.3.0",
    "required_templates_version": "0.3.0",
    "python_version": "3.11.0 (main, ...)",
    "pytorch_version": "2.0.0",
    "embedded_python": false,
    "argv": ["main.py", "--listen", "127.0.0.1"]
  },
  "devices": [
    {
      "name": "NVIDIA RTX 4090",
      "type": "cuda",
      "index": 0,
      "vram_total": 24576,
      "vram_free": 18432,
      "torch_vram_total": 24576,
      "torch_vram_free": 18432
    }
  ]
}
```

**字段说明**：
| 字段 | 说明 |
|------|------|
| os | 操作系统（nt=Windows, posix=Linux/Mac） |
| ram_total | 总RAM字节数 |
| ram_free | 可用RAM字节数 |
| comfyui_version | ComfyUI版本 |
| vram_total | 显存总量（MB） |
| vram_free | 可用显存（MB） |

### 2. 获取功能标志

**端点**：`GET /features`

**描述**：获取服务器支持的功能标志

**响应**：
```json
{
  "custom_nodes_from_web": true
}
```

---

## 错误处理

### HTTP 状态码

| 状态码 | 说明 |
|--------|------|
| 200 | 请求成功 |
| 400 | 请求参数错误或工作流验证失败 |
| 403 | 跨域安全检查失败（Host != Origin） |
| 404 | 资源不存在 |
| 500 | 服务器内部错误 |

### 错误响应格式

**验证失败**：
```json
{
  "error": "Invalid prompt",
  "node_errors": {
    "1": "CLIPTextEncode not found",
    "2": "Invalid input: seed must be positive"
  }
}
```

**执行错误**（通过WebSocket）：
```json
{
  "type": "execution_error",
  "data": {
    "prompt_id": "...",
    "node_id": "2",
    "exception_message": "CUDA out of memory",
    "exception_type": "RuntimeError"
  }
}
```

---

## 完整示例

### Python 示例

```python
import requests
import json
import websocket
import threading

# HTTP API 请求
def submit_workflow():
    url = "http://127.0.0.1:8188/prompt"
    
    workflow = {
        "1": {
            "inputs": {"text": "a beautiful landscape"},
            "class_type": "CLIPTextEncode(prompt)"
        }
    }
    
    response = requests.post(url, json={"prompt": workflow})
    result = response.json()
    
    return result['prompt_id']

# WebSocket 实时监听
def on_message(ws, message):
    data = json.loads(message)
    print(f"Event: {data['type']}")
    print(f"Data: {json.dumps(data['data'], indent=2)}")

def on_error(ws, error):
    print(f"Error: {error}")

def monitor_execution(prompt_id):
    ws_url = "ws://127.0.0.1:8188/ws?clientId=my-client"
    ws = websocket.WebSocketApp(
        ws_url,
        on_message=on_message,
        on_error=on_error
    )
    ws.run_forever()

if __name__ == "__main__":
    # 提交工作流
    prompt_id = submit_workflow()
    print(f"Submitted prompt: {prompt_id}")
    
    # 监听执行进度
    threading.Thread(target=monitor_execution, args=(prompt_id,), daemon=True).start()
    
    # 等待结果
    import time
    time.sleep(60)
```

### JavaScript 示例

```javascript
// HTTP API 请求
async function submitWorkflow() {
  const workflow = {
    "1": {
      "inputs": { "text": "a beautiful landscape" },
      "class_type": "CLIPTextEncode(prompt)"
    }
  };
  
  const response = await fetch("http://127.0.0.1:8188/prompt", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt: workflow })
  });
  
  const result = await response.json();
  return result.prompt_id;
}

// WebSocket 实时监听
function monitorExecution(promptId) {
  const ws = new WebSocket("ws://127.0.0.1:8188/ws?clientId=my-client");
  
  ws.onopen = () => {
    console.log("Connected to ComfyUI");
  };
  
  ws.onmessage = (event) => {
    const data = JSON.parse(event.data);
    console.log(`Event: ${data.type}`);
    console.log(`Data:`, data.data);
    
    if (data.type === "execution_complete") {
      console.log("Execution finished!");
      console.log("Outputs:", data.data.outputs);
    }
  };
  
  ws.onerror = (error) => {
    console.error("WebSocket error:", error);
  };
}

// 主程序
(async () => {
  const promptId = await submitWorkflow();
  console.log(`Submitted: ${promptId}`);
  
  monitorExecution(promptId);
})();
```

---

## 常见问题

### Q: 如何获取生成的图像？

A: 执行完成后，通过WebSocket的`execution_complete`事件获取outputs，然后调用`GET /view?filename=xxx`下载。

### Q: 工作流验证失败怎么办？

A: 检查提交的prompt JSON结构，确保：
1. 所有节点ID为字符串
2. 节点引用的模型和类型存在
3. 参数类型和范围正确

### Q: 如何中断长时间运行的任务？

A: 调用`POST /interrupt`或`POST /interrupt`带上prompt_id。

### Q: WebSocket 连接断开后如何重连？

A: 重新连接时使用原clientId，服务器会恢复session状态。

---

## 参考资源

- [ComfyUI官方文档](https://docs.comfy.org/zh-CN/)
- [ComfyUI GitHub](https://github.com/comfyanonymous/ComfyUI)
- [API教程](https://blog.csdn.net/ddafei/article/details/140328897)

---

## 文档参考资源

本文档已参考以下官方资源编写：

1. **[CSDN ComfyUI API调用示例](https://blog.csdn.net/ddafei/article/details/140328897)**
   - ComfyUI API 接口调用实践指南
   - 工作流提交、历史查询、文件上传等示例
   - 真实的请求/响应示例

2. **[ComfyUI 官方文档 - 通信路由](https://docs.comfy.org/zh-CN/development/comfyui-server/comms_routes)**
   - 完整的路由定义列表
   - WebSocket 通信说明
   - 自定义路由开发指南

3. **[ComfyUI Server.py 源码](https://github.com/comfyanonymous/ComfyUI)**
   - 服务器实现细节
   - 路由定义和中间件
   - 请求/响应处理逻辑

---

**文档版本**：1.1  
**最后更新**：2025-11-22  
**基于ComfyUI**：0.3.0+  
**文档作者**：AI Assistant  
**确认参考资源**：✅ CSDN教程 + ✅ 官方文档 + ✅ 源码分析
