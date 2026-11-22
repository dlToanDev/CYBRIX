# CyberGuard Vision — Phase 3.4–3.8

Python chỉ quan sát ghế, không sửa phiên hoặc giao dịch, không nhận diện mặt và không lưu frame/video. UC-D02–D06, D09–D11. Detector giả luôn phát `SIMULATED`; YOLO trên file phát `VIDEO_DEMO`, trên RTSP phát `CAMERA`.

Chạy từ repository root. Python 3.11+; môi trường xác minh hiện tại dùng Python 3.12.3:

```bash
python3 -m venv --system-site-packages /tmp/cybrix-vision-venv
/tmp/cybrix-vision-venv/bin/python -m pip install pytest
export PYTHONPATH="$PWD/services/image-processing"
/tmp/cybrix-vision-venv/bin/python -m pytest services/image-processing -q
```

Máy hiện tại có cv2/numpy/yaml/requests/jsonschema; **chưa có ultralytics hoặc weights**. Để chạy YOLO, cài service bằng `python -m pip install -e 'services/image-processing[test]'` trong virtualenv có quyền truy cập mạng, rồi tự cấp file weights được phép sử dụng. Service không tự tải weights. Kiểm tra model tùy chọn bằng `CG_VISION_TEST_MODEL=/path/to/local.pt python -m pytest services/image-processing -m model`. Test này chỉ kiểm tra adapter, không thay thế đánh giá trên video thật.

## Cấu hình và chạy

Sao chép `configs/cam-a.example.yaml`, chỉnh nguồn và ROI thật trước khi sử dụng. Tọa độ polygon chuẩn hóa 0..1; cần tối thiểu ba đỉnh, diện tích khác 0, không trùng đỉnh, không tự cắt hoặc chồng cạnh. Từ chối ID trùng và threshold không hợp lệ. Ghế nhận box khi điểm giữa cạnh dưới nằm trong polygon; nhiều ứng viên được phân giải bằng IoU lớn nhất, hòa chọn seat ID theo thứ tự chữ. Mỗi box chỉ gán một ghế.

```bash
python -m cyberguard_vision.run --config services/image-processing/configs/cam-a.example.yaml \
  --video /path/to/owned-video.mp4 --start-at 2026-11-22T03:00:00Z \
  --model /path/to/yolov8n.pt --dry-run --out /tmp/seat-events.jsonl
```

File video bắt buộc `--start-at` có `Z` hoặc offset timezone. RTSP lấy epoch UTC thực, không cần start time. Timestamp file là thời gian frame theo FPS nguồn; video có FPS không xác định bị từ chối an toàn. Hiện dùng FPS container, chưa xác minh timestamp của video variable-frame-rate. Frame index giữ index gốc trước lấy mẫu. `--max-frames N` giới hạn smoke test; `--no-smoothing` chạy baseline.

Để dùng detector giả: `--detector fake:/tmp/boxes.json`. JSON là ánh xạ **index frame gốc** sang các box pixel `[x1,y1,x2,y2,confidence]`, ví dụ `{"0":[[20,20,120,220,0.9]],"2":[]}`. Index không có trong script nghĩa là không phát hiện người. Tọa độ box áp dụng sau resize về `frame_width`. Đây là pipeline `SIMULATED` kể cả khi file đầu vào là video thật.

`--dry-run --out` ghi JSONL hợp đồng event và `<out>.meta.json` gồm video basename, start time, nguồn, cấu hình smoothing, timing và SHA-256 để đánh giá. File output được thay thế atomically; checksum phát hiện metadata cũ nếu tiến trình dừng giữa hai lần thay thế. Không có URI nguồn hoặc token trong summary/metadata. Exit 0 khi có frame dùng được, file đã đọc tới EOF bình thường và không còn rejected/spooled; exit 1 khi file chưa hoàn tất, lỗi hoặc chưa gửi hết. Summary JSON gồm frames, changes, heartbeat, throughput, latency, `file_incomplete` và `conflicting_ids`. `--help` có trên cả bốn CLI.

Metadata `processing` ghi `source_type`, `complete`, `termination_reason`, `processed_start_s`, `processed_end_s`, `end_inclusive`, `last_usable_s`. File lỗi decode trước EOF có `complete: false`, lý do `file_decode_error`, endpoint exclusive tại timestamp đọc lỗi. File dừng bởi `--max-frames` hoặc phím q cũng incomplete và exit 1; output từng phần vẫn được giữ để chẩn đoán. EOF bình thường có `complete: true`, extent kết thúc inclusive ở frame lấy mẫu cuối cùng (giới hạn bảo thủ, không tự ngoại suy phần đuôi chưa lấy mẫu). RTSP có `complete: null`; lỗi đọc có thể phục hồi, không bị coi là file incomplete. Evaluator từ chối file incomplete và sample nhãn ngoài extent đã ghi, thay vì giữ trạng thái cuối để tạo coverage giả.

## API và phục hồi

Đặt `CG_VISION_TOKEN` qua môi trường, dùng token scope `seat:observe`; không đưa token lên dòng lệnh. Chạy cùng lệnh trên nhưng thay `--dry-run` bằng `--api http://localhost:3000 --spool /tmp/vision-spool.jsonl`. API URL nhận origin, base `/api/v1` hoặc endpoint đầy đủ `/api/v1/internal/seat-observations`.

Event ID xác định `camera-seat-epochMilliseconds`. Timestamp quan sát không phụ thuộc thời điểm replay nên chạy lại cùng video/start time không nhân đôi. Mỗi ghế gửi thay đổi và heartbeat sau tối đa 10 giây không phát event của chính ghế đó; thay đổi ghế khác không chặn heartbeat. Ban đầu ghế chưa có thông tin phát UNKNOWN. Khung đen/mất frame không tính là vắng người; sau 5 giây không có frame dùng được chuyển UNKNOWN, xóa lịch sử. RTSP reconnect backoff 1,2,4,8,16,30 giây, vẫn yield lỗi mỗi giây giữa các lần thử; capture có open/read timeout 5 giây. File EOF bình thường dừng; backend chịu trách nhiệm stale camera sau khi tiến trình ngừng gửi.

Publisher gửi tối đa 100 events/request. 5xx, timeout và response thiếu acknowledgement retry hữu hạn với exponential backoff+jitter; mọi 4xx là terminal, không retry và được đếm rejected. `accepted` và `stale` tính delivered, `duplicate` đếm riêng. Không hiển thị response body hoặc exception requests chứa bí mật; không theo redirect. Rejected terminal được loại khỏi spool, caller phải kiểm tra report/exit code để xử lý.

Spool JSONL ghi trước network I/O, khóa `flock` qua sidecar, file tạm/fsync/atomic replace giữ lại toàn bộ event chưa xác nhận. Crash có thể gửi lại ID nhưng không mất pending event; backend dedup. Replay đầu lần chạy, giữ record hỏng để người vận hành sửa, giữ record thiếu acknowledgement; hai publisher dùng chung path không ghi đè nhau. Dùng filesystem local hỗ trợ `flock`/atomic replace. Spool không tự hết hạn: API có giới hạn timestamp 24 giờ nên dữ liệu cũ bị rejected terminal. Retry đồng bộ có thể làm chậm processing khi API hỏng; cần giám sát spool/dung lượng và restart/flush khi API phục hồi. Đây là service một camera/process.

Trước HTTP, publisher gộp payload giống hệt nhau theo event ID trên toàn spool, rồi batch các ID duy nhất; một acknowledgement hợp lệ xử lý tất cả bản sao tương đương. `accepted`/`duplicate`/`rejected` đếm ID gửi, `spooled` đếm dòng còn trên đĩa. Response lặp ID cho một request ID duy nhất vẫn bị coi là mơ hồ và giữ pending. Payload khác nhau dùng cùng ID không được gửi hoặc tự chọn một bản: giữ **mọi** bản sao, báo số ID qua `conflicting_ids`. Để sửa, dừng mọi writer dùng spool, backup, nhóm dòng theo ID và đối chiếu nguồn/observation đã lưu ở API; chỉ hợp nhất theo payload gốc đã xác minh, ghi lại quyết định sửa. Chưa xác minh được thì giữ nguyên để xử lý, không tự đổi occupancy/confidence hoặc đổi ID để né xung đột. `publish()` kiểm tra xung đột với cả spool cũ; backlog ID khác vẫn chỉ replay khi `flush_spool()`/khởi động lại, chưa tự drain trong process đang chạy.

Backend từ chối timestamp tương lai hoặc quá 24 giờ. Start time mẫu mang tính lịch sử: đối với demo API, dùng timestamp thật của video gần hiện tại, không phát nhanh toàn bộ tương lai của một kịch bản. Bộ `simulate` chỉ sinh file, không giả vờ đã đồng bộ API hoặc tạo gaming session.

```bash
python -m cyberguard_vision.simulate --scenario datasets/synthetic/seat-scenario-demo.yaml \
  --out /tmp/simulated-seat-events.jsonl
```

Kịch bản có S-08 OCCUPIED t+10, S-09 OCCUPIED t+20, heartbeat mỗi 10 giây, không event từ t+300; phiên chơi và cảnh báo do backend quản lý. `--start-at` ghi đè timestamp ví dụ khi cần.

## ROI và đánh giá

```bash
python -m cyberguard_vision.roi_tool --config services/image-processing/configs/cam-a.example.yaml --validate-only
python -m cyberguard_vision.roi_tool --config /tmp/cam.yaml --seat-id S-08 \
  --polygon '0,0;0.5,0;0.5,1;0,1' --out /tmp/cam-updated.yaml
python -m cyberguard_vision.evaluate --pred /tmp/seat-events.jsonl --labels /path/to/labels.csv \
  --split test --out /tmp/evaluation.json
```

`roi_tool` không có `--polygon` sẽ mở frame để click đỉnh: u undo, c clear, Enter lưu, q hủy. GUI và `run --display` cần OpenCV có GUI; môi trường headless đã kiểm chứng đường headless, chưa kiểm chứng GUI. Không lưu ảnh để chỉnh ROI.

Định dạng nhãn, kết quả đo synthetic, quy trình thu thập video có đồng ý và phần real-model còn mở: [evaluation.md](../../docs/subjects/02-image-processing/evaluation.md). Tái lập benchmark:

```bash
PYTHONPATH=services/image-processing /tmp/cybrix-vision-venv/bin/python \
  services/image-processing/tools/measure_synthetic.py \
  --workdir /tmp/cybrix-vision-measured --results docs/subjects/02-image-processing/results
```

Test cuối đã chạy: **69 passed, 1 skipped**; skip là real-model opt-in. Video test và benchmark nằm trong `/tmp`, không commit video. Không có đánh giá mô hình thật đã hoàn thành.

## Demo không cần video/camera/YOLO

Người dùng đã chọn mô phỏng trước khi có dữ liệu thật. Chạy tại repository root:

```bash
npm run demo:vision
npm run demo:vision -- --live
```

Lệnh đầu chỉ sinh `tmp/vision-demo/simulated-room.avi`, config, boxes và quan sát JSONL: video có hai ghế, hình người vẽ bằng OpenCV và đoạn khung đen. Không cần token hoặc weights. Lệnh `--live` cần API dev đang chạy, seed local, `CAMERA_SECRET_KEY`, `SEED_ADMIN_PASSWORD` và `CG_VISION_TOKEN` trong `.env` (wrapper dùng `SEED_VISION_TOKEN` nếu chưa đặt runtime token). Tạo camera riêng `cam-sim-demo`, gán ROI cho S-08/S-09 và chỉ gửi quan sát; không mở/đóng phiên hay thu tiền.

Mở `/cameras` và `/floor`: S-09 có người, ghế mang nhãn DEMO. Live replay công khai dùng quan sát lịch sử 240 giây để thấy cảnh báo mismatch với ngưỡng 180 giây mặc định, rồi gửi heartbeat mỗi 10 giây trong 120 giây. `--duration=300` đổi thời gian giữ tín hiệu; `--api=http://localhost:3200` chọn API khác. Nếu S-09 đang có phiên, hệ thống sẽ không tạo mismatch. Nhấn Ctrl+C rồi đợi camera stale (mặc định 30 giây) để thấy UNKNOWN. Số đo FakeDetector không phải độ chính xác hoặc FPS YOLO.

ROI chỉnh trên Web có nút **Xuất cấu hình Python** sau khi lưu. File JSON xuất dùng mã camera/ghế (không phải UUID), cùng polygon đã lưu; JSON được `load_config` đọc trực tiếp như YAML. Chạy lại runner bằng file này để áp dụng hình học mới:

```bash
python -m cyberguard_vision.run --config ~/Downloads/cam-a.json --video /path/to/local.mp4 \
  --start-at 2026-11-23T00:00:00Z --detector yolo:/path/to/local-weights.pt --dry-run --out tmp/seat-events.jsonl
```

File xuất không chứa nguồn camera hay token; `source` là placeholder, cần dùng `--video` hoặc tự đặt nguồn cục bộ. Khởi động lại runner sau khi đổi ROI. Khi dùng fake detector, thay `--detector` bằng `fake:/path/to/boxes.json`; output luôn SIMULATED.

Kiểm thử hồi quy sau review: spool gộp các bản sao giống nhau theo event ID trước khi gửi; payload khác nhau dùng chung ID được giữ lại để xử lý, không bị xóa âm thầm. File video lỗi giải mã giữa chừng, giới hạn `--max-frames` hoặc dừng display được ghi incomplete và trả exit 1; evaluator từ chối dùng phần chưa xử lý để tính metric. Metadata mới có phạm vi khung đã đọc để kiểm tra coverage.
