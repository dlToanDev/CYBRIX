# Đánh giá Python Vision — UC-D11

**Real-model evaluation: chưa hoàn thành.** Không có video thật do nhóm sở hữu/có đồng ý và được gán nhãn; môi trường không có `ultralytics` hoặc YOLO weights. Không tuyên bố độ chính xác detector hoặc hoàn tất Task 3.8 thực nghiệm thật. Kết quả dưới đây đo trên video grayscale tự sinh và `FakeDetector`, toàn bộ event có `source: SIMULATED`.

## Nhãn và phương pháp

CSV dùng các cột `video,seat_id,start_s,end_s,label,split`. Label là `OCCUPIED` hoặc `EMPTY`, split là `train`/`test`. Ví dụ định dạng:

```csv
video,seat_id,start_s,end_s,label,split
owned-train-01.mp4,S-08,0,10,EMPTY,train
owned-test-01.mp4,S-08,0,12,OCCUPIED,test
```

Một video chỉ được xuất hiện ở một split, kể cả nhãn các ghế khác nhau; evaluator từ chối leakage theo video và interval chồng nhau trên cùng ghế. Khoảng là `[start_s,end_s)`, thời gian tính từ đầu video. Chỉ chỉnh ROI/threshold trên train, khóa cấu hình trước khi chạy test. Không commit video riêng tư; có thể đặt nhãn cục bộ dưới `datasets/samples/labels/`. Theo phạm vi được giao, hướng dẫn nhãn được lưu tại tài liệu này thay vì tạo file ngoài scope ở dataset samples.

Evaluator lấy mẫu trên lưới `k/sample_hz`, mặc định 1 Hz, chỉ trong khoảng đã gán nhãn. Lấy trạng thái gần nhất trước hoặc tại sample; trước event đầu là UNKNOWN. Không tự suy EMPTY khi thiếu dự đoán. Confusion chỉ đếm hai trạng thái đã biết; UNKNOWN tách riêng, `unknown_rate=unknown/total`, `coverage=known/total`. Precision/recall/F1 có mẫu số 0 trả `null`; toàn UNKNOWN có cả ba metric `null`. Cần đọc metric cùng coverage; việc loại UNKNOWN có thể làm metric trên phần đã biết trông tốt hơn. Trạng thái được giữ tới event kế tiếp, không tự suy camera stale trong evaluator: cần đưa event UNKNOWN/outage vào dự đoán khi đánh giá sự cố.

Prediction JSONL từ runner tuân schema dùng chung, kèm `<pred>.meta.json` có `video` (basename duy nhất), `start_at` UTC và checksum. Không chỉnh metadata thủ công để làm đẹp kết quả. Với nhiều video có thể dùng JSONL đánh giá riêng, mỗi dòng `{"video":"owned-test-01.mp4","seat_id":"S-08","ts":1.0,"occupancy":"EMPTY","source":"VIDEO_DEMO"}`. `video` phải khớp CSV và duy nhất trong tập; dạng này là input đánh giá, không gửi API. Metadata checksum nếu có phải khớp nội dung file.

Sau sửa review F3, runner ghi thêm `processing`: loại nguồn, completion, lý do dừng, start/end extent, endpoint inclusive/exclusive và timestamp frame dùng được cuối. File đọc lỗi trước EOF hoặc dừng bởi frame limit/phím q có `complete: false` và exit 1; evaluator **từ chối** toàn bộ run incomplete, không xuất bảng metric cho phần chưa đọc bằng carry-forward. Cần sửa nguồn/chạy hết file rồi đánh giá lại. RTSP mất frame rồi phục hồi không phải lỗi hoàn tất file (`complete: null`). File EOF bình thường chỉ cho phép sample nhãn trong extent đã ghi: endpoint inclusive ở timestamp frame lấy mẫu cuối; nhãn có sample vượt endpoint bị từ chối. Giới hạn này bảo thủ với lưới đánh giá mịn hơn lưới xử lý, tránh ngoại suy phần đuôi chưa quan sát. Timestamp lỗi file là endpoint exclusive.

Metadata cũ có `summary.failed_frames > 0` cũng bị từ chối. Format legacy không có completion/extent vẫn đọc được để tương thích artifact đã lưu, nhưng không chứng minh đã đọc hết nguồn; phải kiểm tra provenance/nguồn hoặc chạy lại để có metadata mới trước khi dùng cho kết luận real-data. JSONL đánh giá bên ngoài không có metadata cũng cần tự xác minh phạm vi xử lý; công cụ không suy đoán completion từ event cuối cùng. Kết quả synthetic bên dưới là bằng chứng đo trước sửa, không được chạy lại hoặc sửa số trong lượt fix này; real-model gate vẫn mở.

## Kết quả synthetic đã chạy

Benchmark tái lập ở `services/image-processing/tools/measure_synthetic.py`, lệnh trong README service. Một video MJPG grayscale 40 giây, nguồn 10 FPS, xử lý 5 FPS, 320×240, hai ghế. S-08 chuyển EMPTY/OCCUPIED theo các đoạn đã khai báo, S-09 luôn EMPTY; script thêm false positives/false negatives, box lối đi và 6 giây khung đen t=18–24. Nhãn fixture được tạo bằng kịch bản, **không phải nhãn video người thật**. Không có train tuning; split `test` ở đây chỉ kiểm tra đường chạy công cụ, không chứng minh khả năng tổng quát.

Đo trên CPU **11th Gen Intel Core i5-1135G7 @ 2.40GHz**, Python 3.12.3, OpenCV 5.0.0, NumPy 2.5.3, Linux x86_64; không dùng accelerator. Mỗi run có 200 sampled frames, 170 usable, 30 black; 80 seat samples tại 1 Hz, 2 UNKNOWN.

| Đo | Baseline không smoothing | Smoothing mặc định |
|---|---:|---:|
| OCCUPIED precision / recall / F1 | 0.8500 / 0.8500 / 0.8500 | 0.5556 / 0.7500 / 0.6383 |
| EMPTY precision / recall / F1 | 0.9483 / 0.9483 / 0.9483 | 0.9020 / 0.7931 / 0.8440 |
| UNKNOWN rate / coverage | 0.0250 / 0.9750 | 0.0250 / 0.9750 |
| State changes | 26 | 9 |
| Wall seconds | 0.1188107870 | 0.2844988390 |
| Throughput, sampled frames/s | 1683.3488 | 702.9906 |
| Processing latency mean / max, ms | 0.1725 / 0.5415 | 0.3012 / 1.5829 |

Confusion, hàng truth, cột prediction, thứ tự `OCCUPIED, EMPTY`: baseline `[[17,3],[3,55]]`; smoothing `[[15,5],[12,46]]`. UNKNOWN bị loại khỏi các ma trận này. Smoothing giảm nhấp nháy nhưng làm chậm chuyển trạng thái; trên fixture chuyển trạng thái ngắn này F1 **giảm**. Giữ nguyên kết quả đo, chưa tuning trên test.

Throughput là sampled frames chia wall time trong runner, gồm decode/output; latency là detect giả + mapping + tracker + dựng event, không gồm decode, publish, khởi động Python hoặc suy luận YOLO. Chỉ có một lần đo mỗi cấu hình, có nhiễu scheduling/cache. Các con số cao này không đại diện tốc độ camera thời gian thực hoặc YOLO. Artifact đầy đủ: [baseline](results/synthetic-baseline.json), [smoothing](results/synthetic-smoothing.json), [environment](results/synthetic-environment.json).

## Kiểm chứng công cụ và giới hạn

Lệnh cuối: `/tmp/cybrix-vision-venv/bin/python -m pytest services/image-processing -q --junitxml=docs/subjects/02-image-processing/reports/pytest.xml` → **69 passed, 1 skipped in 16.11s**. [JUnit evidence](reports/pytest.xml). Test bao gồm geometry suy biến/tự cắt, overlap và lối đi, đổi độ phân giải, smoothing/hysteresis, mất frame→UNKNOWN, phục hồi, state changes+heartbeat từng ghế, video tổng hợp, CLI fake/source SIMULATED, schema, timezone, deterministic IDs, split/interval/UNKNOWN metrics và checksum.

Live HTTP mock kiểm tra 503 hai lần rồi 202, 4xx terminal, timeout có giới hạn, batch ≤100, accepted/duplicate/stale/rejected, spool offline→flush, partial acknowledgement, record hỏng, concurrent writers và lỗi atomic replace. Sandbox cấm localhost socket mặc định nên lần chạy đầy đủ dùng escalation được duyệt. `pytest` đã cài thành công trong virtualenv `/tmp`; không còn blocker pytest/local mock. Real-model test opt-in bị skip vì chưa có weights/dataset. GUI ROI/display chưa thử trong môi trường headless. RTSP reconnect được kiểm tra bằng capture giả, chưa xác minh camera RTSP thật. File timestamp hiện dựa FPS container; VFR chưa xác minh.

## Công việc real-data còn mở

1. Thu video được phép sử dụng/có đồng ý, ghi rõ nguồn, phạm vi sử dụng, quyền truy cập và retention; không thu danh tính hoặc nhận diện mặt. Không commit video.
2. Thu các clip độc lập cho người đi ngang, đứng sau ghế, ghế kề nhau, che một phần, khung đen/mất video, low FPS, đổi góc camera và ít nhất hai độ phân giải. Test geometry/script chỉ xác minh logic, chưa chứng minh phân biệt người đứng với ngồi.
3. Gán nhãn interval theo từng ghế; tách train/test theo video, tốt hơn theo buổi quay/camera để tránh leakage; lưu manifest split và provenance.
4. Cài ultralytics, cấp weights local; chỉnh ROI và thresholds trên train. Chạy cùng test set với và không smoothing, giữ nguyên threshold; lưu output, metadata và cấu hình. API live chỉ nhận timestamp không ở tương lai và không quá 24 giờ; đánh giá offline không cần API.
5. Chạy evaluator `--split test`, lưu confusion, metrics, UNKNOWN/coverage; đo lại FPS/latency trên CPU/GPU thực, ghi weights/version và sự cố. Chỉ sau đó bổ sung số đo thật và đánh giá điều kiện hoàn thành thực nghiệm 3.8.

Pipeline chỉ quan sát ghế; backend xử lý gaming sessions, camera stale và mismatch. Không tự kết thúc phiên khi EMPTY, không kết luận gian lận. Trạng thái phase và tài liệu ngoài scope được giữ nguyên.
