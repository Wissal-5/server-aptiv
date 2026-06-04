package backend2.demo.service;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.apache.poi.hssf.usermodel.HSSFWorkbook;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import backend2.demo.entity.DataEntity;
import backend2.demo.entity.LogEntity;
import backend2.demo.repository.DataRepository;
import backend2.demo.repository.LogRepository;
import jakarta.transaction.Transactional;

@Service
public class ExcelService {

    @Autowired private DataRepository repo;
    @Autowired private LogRepository logRepository;

    @Transactional
    public ImportResult importExcel(MultipartFile file, String username) throws Exception {
        
        // supporte .xlsx ET .xls
        String filename = file.getOriginalFilename();
        Workbook wb;
        if (filename != null && filename.endsWith(".xls")) {
            wb = new HSSFWorkbook(file.getInputStream());
        } else {
            wb = new XSSFWorkbook(file.getInputStream());
        }

        Sheet sheet = wb.getSheetAt(0);
        List<String> duplicates = new ArrayList<>();
        int inserted = 0;

        for (Row row : sheet) {
            if (row.getRowNum() == 0) continue; // skip header
            try {
                String hostname = getCellValue(row, 1);
                if (hostname.isEmpty()) continue;

                if (repo.findByHostname(hostname).isPresent()) {
                    duplicates.add(hostname);
                    continue;
                }

                DataEntity d = new DataEntity();
                d.setState(getCellValue(row, 0));
                d.setHostname(hostname);
                d.setUsername(getCellValue(row, 2));
                d.setPassword(getCellValue(row, 3));
                d.setIpAddress(getCellValue(row, 4));
                d.setOs(getCellValue(row, 5));
                repo.save(d);
                inserted++;

            } catch (Exception e) {
                System.out.println("=== IMPORT skip row " + row.getRowNum() + ": " + e.getMessage());
            }
        }
        wb.close();

        // log l'import
        LogEntity log = new LogEntity();
        log.setUsername(username);
        log.setAction("IMPORT");
        log.setHostname("—");
        log.setDetail(inserted + " ligne(s) importée(s)" +
            (duplicates.isEmpty() ? "" : " | " + duplicates.size() + " ignoré(s): " + String.join(", ", duplicates)));
        log.setDate(LocalDateTime.now());
        logRepository.save(log);

        return new ImportResult(inserted, duplicates); 
    }

    //  lecture cellule — gère STRING, NUMERIC, BOOLEAN, FORMULA, BLANK
    private String getCellValue(Row row, int index) {
        try {
            Cell cell = row.getCell(index, Row.MissingCellPolicy.RETURN_BLANK_AS_NULL);
            if (cell == null) return "";
            switch (cell.getCellType()) {
                case STRING:
                    return cell.getStringCellValue().trim();
                case NUMERIC:
                    //   password "123" vient comme NUMERIC
                    double val = cell.getNumericCellValue();
                    return (val == Math.floor(val)) ? String.valueOf((long) val) : String.valueOf(val);
                case BOOLEAN:
                    return String.valueOf(cell.getBooleanCellValue());
                case FORMULA:
                    try { return cell.getStringCellValue().trim(); }
                    catch (Exception e) { return String.valueOf((long) cell.getNumericCellValue()); }
                case BLANK:
                default:
                    return "";
            }
        } catch (Exception e) {
            return "";
        }
    }

    public static class ImportResult {
        public int inserted;
        public List<String> duplicates;
        public ImportResult(int i, List<String> d) { this.inserted = i; this.duplicates = d; }
    }
}